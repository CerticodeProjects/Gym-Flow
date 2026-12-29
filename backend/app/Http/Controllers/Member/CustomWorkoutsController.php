<?php

namespace App\Http\Controllers\Member;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomWorkoutsController extends Controller
{
    /**
     * GET /api/v1/member/custom-workouts
     * Returns custom & AI routines belonging strictly to the authenticated member.
     */
    public function index(Request $request): JsonResponse
    {
        $rows = $request->user()
            ->customWorkouts()
            ->orderByDesc('id')
            ->get();

        $active = $rows->where('is_archived', false)
            ->values()
            ->map(fn ($w) => $w->toFrontendArray());

        $archived = $rows->where('is_archived', true)
            ->values()
            ->map(fn ($w) => $w->toFrontendArray());

        return response()->json([
            'success'  => true,
            'data'     => $active,
            'archived' => $archived,
        ]);
    }

    /**
     * POST /api/v1/member/custom-workouts
     * Creates or updates a user's custom/AI routine idempotently by client_id.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_id'         => ['required', 'string', 'max:120'],
            'title'             => ['required', 'string', 'max:255'],
            'slug'              => ['nullable', 'string', 'max:255'],
            'category'          => ['nullable', 'string', 'max:80'],
            'difficulty'        => ['nullable', 'string', 'max:40'],
            'duration_minutes'  => ['nullable', 'integer', 'min:0', 'max:600'],
            'calories'          => ['nullable', 'integer', 'min:0', 'max:10000'],
            'sets'              => ['nullable', 'integer', 'min:0', 'max:200'],
            'reps'              => ['nullable', 'integer', 'min:0', 'max:500'],
            'sets_reps'         => ['nullable', 'string', 'max:120'],
            'description'       => ['nullable', 'string', 'max:5000'],
            'equipment'         => ['nullable', 'string', 'max:120'],
            'primary_muscle'    => ['nullable', 'string', 'max:80'],
            'exercise_type'     => ['nullable', 'string', 'max:40'],
            'routine_exercises' => ['nullable', 'array'],
            'is_archived'       => ['nullable', 'boolean'],
            'created_at'        => ['nullable', 'date'],
        ]);

        $user = $request->user();
        $clientId = trim($validated['client_id']);

        $existing = $user->customWorkouts()->where('client_id', $clientId)->first();

        $record = $user->customWorkouts()->updateOrCreate(
            ['user_id' => $user->id, 'client_id' => $clientId],
            [
                'title'             => trim($validated['title']),
                'slug'              => $validated['slug'] ?? $clientId,
                'category'          => $validated['category'] ?? 'Custom Routine',
                'difficulty'        => $validated['difficulty'] ?? 'intermediate',
                'duration_minutes'  => $validated['duration_minutes'] ?? 45,
                'calories'          => $validated['calories'] ?? 300,
                'sets'              => $validated['sets'] ?? 0,
                'reps'              => $validated['reps'] ?? 10,
                'sets_reps'         => $validated['sets_reps'] ?? null,
                'description'       => $validated['description'] ?? '',
                'equipment'         => $validated['equipment'] ?? null,
                'primary_muscle'    => $validated['primary_muscle'] ?? ($validated['category'] ?? 'Custom Routine'),
                'exercise_type'     => $validated['exercise_type'] ?? 'strength',
                'routine_exercises' => $validated['routine_exercises'] ?? [],
                'is_archived'       => (bool) ($validated['is_archived'] ?? false),
                'client_created_at' => isset($validated['created_at']) ? new \DateTime($validated['created_at']) : ($existing?->client_created_at ?? now()),
            ]
        );

        return response()->json([
            'success' => true,
            'data'    => $record->toFrontendArray(),
        ], $existing ? 200 : 201);
    }

    /**
     * PATCH /api/v1/member/custom-workouts/{clientId}/archive
     */
    public function toggleArchive(Request $request, string $clientId): JsonResponse
    {
        $validated = $request->validate([
            'is_archived' => ['required', 'boolean'],
        ]);

        $record = $request->user()
            ->customWorkouts()
            ->where('client_id', $clientId)
            ->first();

        if (! $record) {
            return response()->json(['message' => 'Custom workout not found.'], 404);
        }

        $record->is_archived = (bool) $validated['is_archived'];
        $record->save();

        return response()->json([
            'success' => true,
            'data'    => $record->toFrontendArray(),
        ]);
    }

    /**
     * DELETE /api/v1/member/custom-workouts/{clientId}
     */
    public function destroy(Request $request, string $clientId): JsonResponse
    {
        $record = $request->user()
            ->customWorkouts()
            ->where('client_id', $clientId)
            ->first();

        if (! $record) {
            return response()->json(['message' => 'Custom workout not found.'], 404);
        }

        $record->delete();

        return response()->json([
            'success' => true,
            'message' => 'Custom workout removed.',
        ]);
    }
}

