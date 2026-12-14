<?php

namespace App\Http\Controllers;

use App\Models\ContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContactController extends Controller
{
    /**
     * POST /api/v1/contact
     * Public endpoint storing website Contact Us inquiries in SQLite.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'category' => ['nullable', 'string', 'max:60'],
            'subject' => ['required', 'string', 'max:200'],
            'message' => ['required', 'string', 'max:4000'],
        ]);

        $msg = ContactMessage::create([
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'category' => trim($validated['category'] ?? '') ?: 'General',
            'subject' => trim($validated['subject']),
            'message' => trim($validated['message']),
            'status' => 'unread',
        ]);

        return response()->json([
            'success' => true,
            'data' => $msg->toFrontendArray(),
        ], 201);
    }

    /**
     * GET /api/v1/admin/contact
     */
    public function adminIndex(): JsonResponse
    {
        $items = ContactMessage::orderByDesc('id')
            ->get()
            ->map(fn (ContactMessage $m) => $m->toFrontendArray());

        return response()->json([
            'success' => true,
            'count' => $items->count(),
            'data' => $items,
        ]);
    }

    /**
     * PATCH /api/v1/admin/contact/{id}
     */
    public function adminUpdate(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:unread,replied,archived'],
            'reply_text' => ['nullable', 'string', 'max:4000'],
        ]);

        $msg = ContactMessage::findOrFail($id);
        $msg->status = $validated['status'];

        if (! empty($validated['reply_text'])) {
            $msg->reply_text = trim($validated['reply_text']);
            $msg->replied_at = now();
        } elseif ($validated['status'] === 'replied' && ! $msg->replied_at) {
            $msg->replied_at = now();
        }

        $msg->save();

        return response()->json([
            'success' => true,
            'data' => $msg->toFrontendArray(),
        ]);
    }

    /**
     * DELETE /api/v1/admin/contact/{id}
     */
    public function adminDestroy(string $id): JsonResponse
    {
        $msg = ContactMessage::findOrFail($id);
        $msg->delete();

        return response()->json([
            'success' => true,
        ]);
    }
}
