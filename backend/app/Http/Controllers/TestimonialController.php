<?php

namespace App\Http\Controllers;

use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TestimonialController extends Controller
{
    /**
     * GET /api/v1/testimonials
     * Returns only approved testimonials from SQLite for the public marketing site.
     */
    public function publicApproved(): JsonResponse
    {
        $items = Testimonial::with('user')
            ->where('status', 'approved')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Testimonial $t) => $t->toFrontendArray());

        return response()->json([
            'success' => true,
            'count' => $items->count(),
            'data' => $items,
        ]);
    }

    /**
     * POST /api/v1/testimonials
     * Saves a newly submitted user review into SQLite with status='pending'.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'handle' => ['required', 'string', 'max:80'],
            'role' => ['nullable', 'string', 'max:100'],
            'quote' => ['required', 'string', 'max:1000'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'email' => ['nullable', 'email', 'max:255'],
            'avatar_text' => ['nullable', 'string', 'max:8'],
            'avatar_bg' => ['nullable', 'string', 'max:255'],
            'avatar_url' => ['nullable', 'string', 'max:1000'],
        ]);

        $handle = str_starts_with(trim($validated['handle']), '@')
            ? trim($validated['handle'])
            : '@' . trim($validated['handle']);

        $parts = preg_split('/\s+/', trim($validated['name'])) ?: [];
        $fallbackInitials = strtoupper(
            collect($parts)->take(2)->map(fn ($p) => substr($p, 0, 1))->implode('') ?: 'GF'
        );

        $user = $request->user();
        if (! $user && ! empty($validated['email'])) {
            $user = User::where('email', trim($validated['email']))->first();
        }
        $avatarUrl = trim($validated['avatar_url'] ?? '') ?: ($user?->photo_url ?: null);

        $testimonial = Testimonial::create([
            'user_id' => $user?->id,
            'name' => trim($validated['name']),
            'handle' => $handle,
            'role' => trim($validated['role'] ?? '') ?: 'GymFlow Lifter',
            'quote' => trim($validated['quote']),
            'rating' => (int) ($validated['rating'] ?? 5),
            'status' => 'pending',
            'avatar_text' => $validated['avatar_text'] ?: $fallbackInitials,
            'avatar_bg' => $validated['avatar_bg'] ?: 'linear-gradient(135deg, #3f3f46, #18181b)',
            'avatar_url' => $avatarUrl,
            'verified_lifter' => true,
        ]);

        return response()->json([
            'success' => true,
            'data' => $testimonial->toFrontendArray(),
        ], 201);
    }

    /**
     * GET /api/v1/admin/testimonials
     * Returns all testimonials (pending, approved, rejected) for Admin moderation.
     */
    public function adminIndex(): JsonResponse
    {
        $items = Testimonial::with('user')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Testimonial $t) => $t->toFrontendArray());

        return response()->json([
            'success' => true,
            'count' => $items->count(),
            'data' => $items,
        ]);
    }

    /**
     * POST /api/v1/admin/testimonials
     * Allows an authenticated admin to create a pending or approved testimonial directly.
     */
    public function adminStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'handle' => ['required', 'string', 'max:80'],
            'role' => ['nullable', 'string', 'max:100'],
            'quote' => ['required', 'string', 'max:1000'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'status' => ['nullable', 'string', 'in:pending,approved,rejected'],
            'avatar_text' => ['nullable', 'string', 'max:8'],
            'avatar_bg' => ['nullable', 'string', 'max:255'],
            'avatar_url' => ['nullable', 'string', 'max:1000'],
        ]);

        $handle = str_starts_with(trim($validated['handle']), '@')
            ? trim($validated['handle'])
            : '@' . trim($validated['handle']);

        $parts = preg_split('/\s+/', trim($validated['name'])) ?: [];
        $fallbackInitials = strtoupper(
            collect($parts)->take(2)->map(fn ($p) => substr($p, 0, 1))->implode('') ?: 'GF'
        );

        $testimonial = Testimonial::create([
            'name' => trim($validated['name']),
            'handle' => $handle,
            'role' => trim($validated['role'] ?? '') ?: 'Verified Lifter',
            'quote' => trim($validated['quote']),
            'rating' => (int) ($validated['rating'] ?? 5),
            'status' => $validated['status'] ?? 'approved',
            'avatar_text' => $validated['avatar_text'] ?: $fallbackInitials,
            'avatar_bg' => $validated['avatar_bg'] ?: 'linear-gradient(135deg, #3f3f46, #18181b)',
            'avatar_url' => trim($validated['avatar_url'] ?? '') ?: null,
            'verified_lifter' => true,
        ]);

        return response()->json([
            'success' => true,
            'data' => $testimonial->toFrontendArray(),
        ], 201);
    }

    /**
     * PATCH /api/v1/admin/testimonials/{id}/status
     */
    public function adminUpdateStatus(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:pending,approved,rejected'],
        ]);

        $testimonial = Testimonial::findOrFail($id);
        $testimonial->status = $validated['status'];
        $testimonial->save();

        return response()->json([
            'success' => true,
            'data' => $testimonial->toFrontendArray(),
        ]);
    }

    /**
     * DELETE /api/v1/admin/testimonials/{id}
     */
    public function adminDestroy(string $id): JsonResponse
    {
        $testimonial = Testimonial::findOrFail($id);
        $testimonial->delete();

        return response()->json([
            'success' => true,
        ]);
    }
}
