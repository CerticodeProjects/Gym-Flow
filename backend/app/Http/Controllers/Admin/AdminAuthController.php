<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminAuthController extends Controller
{
    /**
     * POST /api/v1/admin/login
     * Authenticates a real SQLite admin account and issues a Sanctum token.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid email or password.',
            ], 401);
        }

        if (strtolower((string) $user->role) !== 'admin') {
            return response()->json([
                'success' => false,
                'message' => 'Access denied. Administrator privileges are required.',
            ], 403);
        }

        // Revoke previous admin console tokens and issue a fresh Sanctum token
        $user->tokens()->where('name', 'admin-console')->delete();
        $token = $user->createToken('admin-console')->plainTextToken;

        return response()->json([
            'success' => true,
            'token' => $token,
            'user' => $this->formatAdminUser($user),
        ]);
    }

    /**
     * GET /api/v1/admin/me
     * Validates an active admin Sanctum token and returns the admin profile.
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'user' => $this->formatAdminUser($request->user()),
        ]);
    }

    /**
     * POST /api/v1/admin/logout
     * Revokes the current admin Sanctum token.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'success' => true,
        ]);
    }

    private function formatAdminUser(User $user): array
    {
        $parts = preg_split('/\s+/', trim((string) $user->name)) ?: [];
        $initials = '';
        foreach (array_slice($parts, 0, 2) as $part) {
            if ($part !== '') {
                $initials .= strtoupper(substr($part, 0, 1));
            }
        }

        return [
            'name' => $user->name,
            'email' => $user->email,
            'role' => 'Super Administrator',
            'avatar' => $initials ?: 'AD',
        ];
    }
}
