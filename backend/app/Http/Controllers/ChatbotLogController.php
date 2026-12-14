<?php

namespace App\Http\Controllers;

use App\Models\ChatbotLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatbotLogController extends Controller
{
    /**
     * POST /api/v1/chatbot/logs
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'question' => ['required', 'string', 'max:1000'],
            'topic' => ['nullable', 'string', 'max:80'],
        ]);

        $log = ChatbotLog::create([
            'question' => trim($validated['question']),
            'topic' => trim($validated['topic'] ?? '') ?: 'General',
            'asked_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'data' => $log->toFrontendArray(),
        ], 201);
    }

    /**
     * GET /api/v1/admin/chatbot-logs
     */
    public function adminIndex(): JsonResponse
    {
        $items = ChatbotLog::orderByDesc('id')
            ->limit(250)
            ->get()
            ->map(fn (ChatbotLog $l) => $l->toFrontendArray());

        return response()->json([
            'success' => true,
            'count' => $items->count(),
            'data' => $items,
        ]);
    }
}
