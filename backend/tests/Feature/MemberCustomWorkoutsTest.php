<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MemberCustomWorkoutsTest extends TestCase
{
    use RefreshDatabase;

    private function makeMember(string $email): User
    {
        return User::factory()->create([
            'email'                => $email,
            'role'                 => 'member',
            'must_change_password' => false,
        ]);
    }

    public function test_custom_workouts_are_persisted_and_scoped_per_user(): void
    {
        $userA = $this->makeMember('lifter.a@gymflow.test');
        $tokenA = $userA->createToken('mobile-app')->plainTextToken;

        $payload = [
            'client_id'         => 'custom-1700000001',
            'title'             => 'Push Power Routine',
            'slug'              => 'custom-1700000001',
            'category'          => 'Chest',
            'difficulty'        => 'intermediate',
            'duration_minutes'  => 50,
            'calories'          => 380,
            'sets'              => 8,
            'reps'              => 10,
            'sets_reps'         => '2 Exercises',
            'description'       => 'Heavy incline + bench',
            'routine_exercises' => [
                ['id' => 'ex-1', 'title' => 'Barbell Bench Press', 'slug' => 'bench-press', 'preferredSets' => 4],
            ],
        ];

        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/v1/member/custom-workouts', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.id', 'custom-1700000001')
            ->assertJsonPath('data.title', 'Push Power Routine');

        // Re-sending same client_id is idempotent (200 update, no duplicates)
        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/v1/member/custom-workouts', array_merge($payload, ['title' => 'Push Power V2']))
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Push Power V2');

        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->getJson('/api/v1/member/custom-workouts')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Push Power V2');

        // Reset cached Sanctum request guard before acting as User B in the same test
        $this->app['auth']->forgetGuards();

        // User B must NOT see or mutate User A's workouts
        $userB = $this->makeMember('lifter.b@gymflow.test');
        $tokenB = $userB->createToken('mobile-app')->plainTextToken;

        $this->withHeader('Authorization', "Bearer {$tokenB}")
            ->getJson('/api/v1/member/custom-workouts')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonCount(0, 'archived');

        $this->withHeader('Authorization', "Bearer {$tokenB}")
            ->deleteJson('/api/v1/member/custom-workouts/custom-1700000001')
            ->assertStatus(404);
    }

    public function test_custom_workout_archive_restore_and_delete(): void
    {
        $user = $this->makeMember('archiver@gymflow.test');
        $token = $user->createToken('mobile-app')->plainTextToken;

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/member/custom-workouts', [
                'client_id' => 'custom-arch-1',
                'title'     => 'Upper Hypertrophy',
            ])
            ->assertStatus(201);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson('/api/v1/member/custom-workouts/custom-arch-1/archive', ['is_archived' => true])
            ->assertStatus(200)
            ->assertJsonPath('data.is_archived', true);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/member/custom-workouts')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonCount(1, 'archived');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->deleteJson('/api/v1/member/custom-workouts/custom-arch-1')
            ->assertStatus(200);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/member/custom-workouts')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonCount(0, 'archived');
    }
}
