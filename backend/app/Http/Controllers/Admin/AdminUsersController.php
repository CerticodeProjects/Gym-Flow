<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MemberPreference;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminUsersController extends Controller
{
    private function formatUser(User $u): array
    {
        $initials = strtoupper(substr($u->name, 0, 2));
        return [
            'id' => (string) $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'role' => $u->role === 'admin' ? 'super_admin' : ($u->role === 'staff' ? 'trainer' : 'athlete'),
            'status' => $u->membership?->status === 'inactive' ? 'suspended' : 'active',
            'workoutsLogged' => $u->progressEntries?->count() ?? 0,
            'streakDays' => $u->days_per_week ?? ($u->progressEntries?->count() ? 5 : 0),
            'joinedDate' => $u->created_at ? $u->created_at->format('M d, Y') : 'Oct 09, 2026',
            'avatarText' => $initials ?: 'GF',
            'avatarBg' => 'linear-gradient(135deg, #6366f1, #4f46e5)',
            'avatarUrl' => $u->photo_url,
            'googleId' => $u->google_id,
            'bio' => $u->fitness_goal
                ? 'Goal: ' . ucwords(str_replace('_', ' ', $u->fitness_goal)) . ' • Training: ' . ucwords(str_replace('_', ' ', $u->training_type ?? 'Hypertrophy')) . ' (' . ($u->days_per_week ?? 4) . 'x/week)'
                : ($u->role === 'admin' ? 'Super Administrator of GymFlow' : 'Registered mobile app member'),
            'membershipTier' => $u->membership?->tier ?? 'Standard Access',
            'phone' => $u->phone,
            'fitnessGoal' => $u->fitness_goal,
            'trainingType' => $u->training_type,
            'daysPerWeek' => $u->days_per_week,
            'heightCm' => $u->height_cm,
            'weightKg' => $u->weight_kg,
        ];
    }

    /**
     * GET /api/v1/admin/users
     * Returns all registered user accounts with their memberships and activity stats.
     */
    public function index(Request $request): JsonResponse
    {
        $users = User::with(['membership', 'progressEntries', 'sessionBookings'])
            ->where(function ($query) {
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
            ->orderBy('id', 'asc')
            ->get();

        $formatted = $users->map(fn (User $u) => $this->formatUser($u));

        return response()->json([
            'success' => true,
            'count' => $formatted->count(),
            'data' => $formatted,
        ]);
    }

    /**
     * POST /api/v1/admin/users
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'training_type' => ['nullable', 'string', 'max:80'],
            'fitness_goal' => ['nullable', 'string', 'max:80'],
            'days_per_week' => ['nullable', 'integer', 'min:1', 'max:7'],
        ]);

        $trainingType = strtolower(str_replace(' ', '_', trim($validated['training_type'] ?? 'hypertrophy')));
        $fitnessGoal = strtolower(str_replace(' ', '_', trim($validated['fitness_goal'] ?? 'build_muscle')));
        $daysPerWeek = (int) ($validated['days_per_week'] ?? 4);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'password' => Hash::make(Str::random(24)),
            'role' => 'member',
            'training_type' => $trainingType,
            'fitness_goal' => $fitnessGoal,
            'days_per_week' => $daysPerWeek,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        Membership::create([
            'user_id' => $user->id,
            'external_id' => 'mem_' . Str::random(10),
            'tier' => 'Standard Access',
            'status' => 'active',
            'expires_at' => now()->addYear(),
        ]);

        MemberPreference::create([
            'user_id' => $user->id,
            'workout_type' => $trainingType,
            'intensity' => 'moderate',
            'weekly_workout_goal' => $daysPerWeek,
        ]);

        $user->load(['membership', 'progressEntries']);

        return response()->json([
            'success' => true,
            'data' => $this->formatUser($user),
        ], 201);
    }

    /**
     * PATCH /api/v1/admin/users/{id}/status
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:active,suspended'],
        ]);

        $user = User::with(['membership', 'progressEntries'])->findOrFail($id);
        $membershipStatus = $validated['status'] === 'suspended' ? 'inactive' : 'active';

        if ($user->membership) {
            $user->membership->status = $membershipStatus;
            $user->membership->save();
        } else {
            Membership::create([
                'user_id' => $user->id,
                'external_id' => 'mem_' . Str::random(10),
                'tier' => $user->role === 'admin' ? 'Admin' : 'Standard Access',
                'status' => $membershipStatus,
                'expires_at' => now()->addYear(),
            ]);
            $user->load('membership');
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatUser($user),
        ]);
    }

    /**
     * DELETE /api/v1/admin/users/{id}
     */
    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = User::findOrFail($id);
        if ($request->user() && $request->user()->id === $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own active administrator account.',
            ], 422);
        }

        $user->delete();

        return response()->json([
            'success' => true,
        ]);
    }
}
