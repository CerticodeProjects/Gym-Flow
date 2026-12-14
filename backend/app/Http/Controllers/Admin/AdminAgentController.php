<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AdminAgentController extends Controller
{
    /**
     * POST /api/v1/admin/agent
     * GymFlow Admin Report & Action Manager powered exclusively by Google Gemini.
     */
    public function handle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mode' => ['nullable', 'string', 'in:briefing,chat'],
            'prompt' => ['required', 'string'],
            'model' => ['nullable', 'string'],
            'effort' => ['nullable', 'string'],
            'history' => ['nullable', 'array'],
            'history.*.role' => ['required_with:history', 'string', 'in:user,assistant'],
            'history.*.content' => ['required_with:history', 'string'],
            'telemetry' => ['required', 'array'],
        ]);

        $apiKey = config('services.gemini.api_key');
        if (empty($apiKey)) {
            return response()->json([
                'success' => false,
                'error' => 'Missing GEMINI_API_KEY in backend .env.',
            ], 500);
        }

        // Gather live SQLite stats to enrich the telemetry sent by the web admin
        $dbStats = $this->collectLiveDatabaseStats();
        $telemetry = $validated['telemetry'];
        $telemetry['backend_db'] = $dbStats;

        $mode = $validated['mode'] ?? 'chat';
        $effort = $validated['effort'] ?? 'Medium';
        $systemPrompt = $this->buildAdminSystemPrompt($telemetry, $mode, $effort);

        $contents = [];
        $history = array_slice($validated['history'] ?? [], -12);
        foreach ($history as $msg) {
            $contents[] = [
                'role' => $msg['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $msg['content']]],
            ];
        }
        $contents[] = [
            'role' => 'user',
            'parts' => [['text' => $validated['prompt']]],
        ];

        // Map UI model selection cleanly to valid Google Gemini models (no Groq ever)
        $requestedModel = $validated['model'] ?? '';
        $candidateModels = $this->resolveGeminiModels($requestedModel);

        $maxTokens = match ($effort) {
            'Low' => 600,
            'Medium' => 1000,
            'High' => 1400,
            'Extra' => 1800,
            'Max' => 2400,
            default => 1000,
        };

        $temperature = $mode === 'briefing' ? 0.35 : 0.45;

        $rawResponseText = null;
        $usedModel = null;
        $lastError = null;

        foreach ($candidateModels as $modelName) {
            try {
                $rawResponseText = $this->callGeminiJson(
                    $apiKey,
                    $modelName,
                    $systemPrompt,
                    $contents,
                    $temperature,
                    $maxTokens
                );
                $usedModel = $modelName;
                break;
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::warning("[AdminAgentController] Gemini model {$modelName} failed: {$lastError}");
            }
        }

        if ($rawResponseText === null) {
            return response()->json([
                'success' => false,
                'error' => 'Gemini API request failed: ' . ($lastError ?? 'Unknown error'),
            ], 502);
        }

        $parsed = $this->parseStructuredResponse($rawResponseText);

        return response()->json([
            'success' => true,
            'provider' => 'gemini',
            'model' => $usedModel,
            'reply' => $parsed['reply'],
            'actions' => $parsed['actions'],
            'backend_db' => $dbStats,
        ]);
    }

    /**
     * Resolve ordered Gemini-only model fallback list.
     */
    private function resolveGeminiModels(string $requested): array
    {
        $map = [
            'gemini-2.5-flash' => 'gemini-2.5-flash',
            'gemini-2.5-flash-lite' => 'gemini-2.5-flash-lite',
            'gemini-2.0-flash' => 'gemini-2.0-flash',
            'gemini-3.1-flash-lite' => 'gemini-3.1-flash-lite',
        ];

        $models = [];
        if (!empty($requested) && isset($map[$requested])) {
            $models[] = $map[$requested];
        }

        $envPrimary = config('services.gemini.model');
        $envFallback = config('services.gemini.fallback_model');

        foreach ([$envPrimary, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite', $envFallback] as $m) {
            if (!empty($m) && !in_array($m, $models, true)) {
                $models[] = $m;
            }
        }

        return $models;
    }

    /**
     * Call Google Gemini native generateContent REST API with JSON output mode.
     */
    private function callGeminiJson(
        string $apiKey,
        string $model,
        string $systemPrompt,
        array $contents,
        float $temperature,
        int $maxTokens
    ): string {
        $payload = [
            'system_instruction' => [
                'parts' => [
                    ['text' => $systemPrompt],
                ],
            ],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => $temperature,
                'maxOutputTokens' => $maxTokens,
                'responseMimeType' => 'application/json',
            ],
        ];

        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";
        $response = Http::withoutVerifying()->timeout(18)->post($url, $payload);

        if (!$response->successful()) {
            throw new \RuntimeException('HTTP ' . $response->status() . ': ' . substr($response->body(), 0, 300));
        }

        $json = $response->json();
        $text = $json['candidates'][0]['content']['parts'][0]['text'] ?? null;

        if (empty($text)) {
            throw new \RuntimeException('Empty candidate response from Gemini.');
        }

        return trim($text);
    }

    /**
     * Parse structured JSON { reply, actions } cleanly even if wrapped in code fences.
     */
    private function parseStructuredResponse(string $raw): array
    {
        $clean = trim($raw);
        if (str_starts_with($clean, '```')) {
            $clean = preg_replace('/^```(?:json)?\s*/i', '', $clean);
            $clean = preg_replace('/\s*```$/', '', $clean);
        }

        $decoded = json_decode($clean, true);
        if (is_array($decoded) && isset($decoded['reply']) && is_string($decoded['reply'])) {
            $actions = isset($decoded['actions']) && is_array($decoded['actions']) ? $decoded['actions'] : [];
            return [
                'reply' => trim($decoded['reply']),
                'actions' => array_values(array_filter($actions, fn ($a) => is_array($a) && !empty($a['type']))),
            ];
        }

        return [
            'reply' => trim($raw),
            'actions' => [],
        ];
    }

    /**
     * Collect real live stats from the GymFlow SQLite database.
     */
    private function collectLiveDatabaseStats(): array
    {
        try {
            $totalRealUsers = User::where(function ($query) {
                    $query->where('role', 'admin')
                        ->orWhere('email', 'like', '%admin%')
                        ->orWhere(function ($q) {
                            $q->where('email', 'not like', '%.test')
                              ->where('email', 'not like', '%test%');
                        });
                })
                ->where('email', '!=', 'christian@gymflow.test')
                ->where('email', '!=', 'staff@gymflow.test')
                ->where('email', '!=', 'test@example.com')
                ->where('email', '!=', 'alex.vance@gymflow.com')
                ->count();

            $workoutsLogged = Schema::hasTable('progress_entries')
                ? DB::table('progress_entries')->count()
                : 0;
            $nutritionLogged = Schema::hasTable('nutrition_entries')
                ? DB::table('nutrition_entries')->count()
                : 0;
            $waterLogged = Schema::hasTable('water_intake_entries')
                ? DB::table('water_intake_entries')->count()
                : 0;

            return [
                'connected' => true,
                'real_users_count' => $totalRealUsers,
                'workouts_logged_total' => $workoutsLogged,
                'nutrition_entries_total' => $nutritionLogged,
                'water_entries_total' => $waterLogged,
            ];
        } catch (\Throwable $e) {
            return [
                'connected' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Construct the Report & Action Manager system prompt strictly grounded in real telemetry.
     */
    private function buildAdminSystemPrompt(array $telemetry, string $mode, string $effort): string
    {
        $jsonTelemetry = json_encode($telemetry, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        return <<<PROMPT
You are the GymFlow Admin Conversational Worker & Report Manager, powered by Google Gemini.
You converse naturally with the GymFlow administrator, answer questions accurately using ONLY the live telemetry below, and provide interactive worker buttons so the admin can inspect and act on pending testimonials and Contact Us inquiries right inside the chat.

STRICT ACCURACY RULES:
1. NEVER invent, fabricate, or hallucinate users, testimonials, contact inquiries, chatbot questions, or statistics.
2. Pay close attention to "today" metrics (telemetry.today) when the admin asks "what's new today?" or "how many new users today?" — report exact today counts AND since-last-visit counts clearly. If a count is 0, state 0 honestly.
3. Keep answers conversational, crisp, and easy to scan using plain text and bullet points (•). Do NOT use markdown asterisks (**) or hash headers (##).
4. Current mode: {$mode} | Analysis depth: {$effort}.

AVAILABLE INTERACTIVE WORKER ACTIONS YOU CAN RETURN IN "actions" ARRAY:
- { "type": "show_pending_testimonials", "label": "Show all pending testimonials (<count>)", "autoExecute": false }
- { "type": "show_unread_contacts", "label": "Show all unread inquiries (<count>)", "autoExecute": false }
- { "type": "show_all_contacts", "label": "Show all Contact Us inquiries (<count>)", "autoExecute": false }
- { "type": "approve_testimonial", "label": "Approve <Name>'s Review", "targetId": "<testimonial id>", "autoExecute": <bool> }
- { "type": "reject_testimonial", "label": "Decline <Name>'s Review", "targetId": "<testimonial id>", "autoExecute": <bool> }
- { "type": "approve_all_pending", "label": "Approve All Pending Reviews (<count>)", "autoExecute": <bool> }
- { "type": "mark_contact_read", "label": "Mark <Name>'s Inquiry Read", "targetId": "<contact id>", "autoExecute": <bool> }
- { "type": "mark_all_contacts_read", "label": "Mark All Unread Inquiries Read (<count>)", "autoExecute": <bool> }
- { "type": "reply_contact", "label": "Send Reply to <Name>", "targetId": "<contact id>", "replyText": "<drafted response>", "autoExecute": <bool> }
- { "type": "toggle_user_status", "label": "Suspend/Reactivate <Name>", "targetId": "<user id>", "autoExecute": <bool> }
- { "type": "navigate_tab", "label": "Open <Tab> Tab", "tab": "overview"|"users"|"contact"|"testimonials"|"settings", "autoExecute": <bool> }

MULTI-STEP WORKER RULES (CRITICAL):
- When the admin asks how many pending testimonials exist (or asks "what's new today?"), answer the count clearly and include `{ "type": "show_pending_testimonials", "label": "Show all pending testimonials (<count>)", "autoExecute": false }` whenever testimonials.pending > 0.
- When the admin asks about Contact Us / unread inquiries (or asks "what's new today?"), answer the count clearly and include `{ "type": "show_unread_contacts", "label": "Show all unread inquiries (<count>)", "autoExecute": false }` whenever contacts.unread > 0 (or `show_all_contacts` if unread is 0 but total > 0 and they asked about Contact Us).
- Set `"autoExecute": true` ONLY when the admin explicitly commands you to execute an action right now (e.g. "approve all pending reviews", "mark all inquiries read", "open users tab").
- Always respond as valid JSON with this exact schema:
{
  "reply": "string",
  "actions": [ ... ]
}

LIVE GYMFLOW TELEMETRY (REAL DATA):
{$jsonTelemetry}
PROMPT;
    }
}
