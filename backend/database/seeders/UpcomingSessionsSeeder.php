<?php

namespace Database\Seeders;

use App\Models\GymSession;
use App\Models\SessionBooking;
use App\Models\Trainer;
use App\Models\User;
use App\Models\Workout;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class UpcomingSessionsSeeder extends Seeder
{
    public function run(): void
    {
        $trainerMarco = Trainer::where('email', 'marco@gymflow.test')->first() ?? Trainer::first();
        $trainerSarah = Trainer::where('email', 'sarah@gymflow.test')->first() ?? Trainer::first();

        $wBench = Workout::where('title', 'like', '%Bench%')->first() ?? Workout::first();
        $wHiit  = Workout::where('category', 'hiit')->first() ?? Workout::first();
        $wLegs  = Workout::where('title', 'like', '%Leg%')->first() ?? Workout::first();
        $wFull  = Workout::where('title', 'like', '%Full Body%')->first() ?? Workout::first();
        $wCore  = Workout::where('title', 'like', '%Core%')->first() ?? Workout::first();
        $wStrength = Workout::where('title', 'like', '%Strength%')->first() ?? Workout::first();

        $users = User::whereIn('id', [1, 11])->orWhere('role', 'member')->get();

        $scheduleTemplates = [
            [
                'title'      => 'Morning HIIT Surge',
                'workout_id' => $wHiit?->id,
                'trainer_id' => $trainerSarah?->id,
                'location'   => 'Cardio Studio',
                'start_hour' => 7,
                'start_min'  => 0,
                'duration'   => 45,
            ],
            [
                'title'      => 'Bench Press Power Hour',
                'workout_id' => $wBench?->id,
                'trainer_id' => $trainerMarco?->id,
                'location'   => 'Main Floor',
                'start_hour' => 9,
                'start_min'  => 30,
                'duration'   => 45,
            ],
            [
                'title'      => 'Core & Stability Flow',
                'workout_id' => $wCore?->id,
                'trainer_id' => $trainerSarah?->id,
                'location'   => 'Studio B',
                'start_hour' => 12,
                'start_min'  => 0,
                'duration'   => 45,
            ],
            [
                'title'      => 'Strength Foundation Lab',
                'workout_id' => $wStrength?->id,
                'trainer_id' => $trainerMarco?->id,
                'location'   => 'Free Weights',
                'start_hour' => 17,
                'start_min'  => 15,
                'duration'   => 50,
            ],
            [
                'title'      => 'Leg Day Crusher',
                'workout_id' => $wLegs?->id,
                'trainer_id' => $trainerMarco?->id,
                'location'   => 'Iron Pit',
                'start_hour' => 18,
                'start_min'  => 30,
                'duration'   => 45,
            ],
            [
                'title'      => 'Full Body Metcon Burn',
                'workout_id' => $wFull?->id,
                'trainer_id' => $trainerSarah?->id,
                'location'   => 'Cardio Studio',
                'start_hour' => 19,
                'start_min'  => 30,
                'duration'   => 45,
            ],
        ];

        // Seed sessions for -1 day to +14 days relative to today
        for ($offset = -1; $offset <= 14; $offset++) {
            $date = Carbon::today()->addDays($offset);

            foreach ($scheduleTemplates as $idx => $tmpl) {
                // Skip some to give realistic variability
                if ($date->isWeekend() && $idx > 3) continue;

                $start = $date->copy()->setTime($tmpl['start_hour'], $tmpl['start_min'], 0);
                $end   = $start->copy()->addMinutes($tmpl['duration']);

                $session = GymSession::firstOrCreate(
                    [
                        'title'     => $tmpl['title'],
                        'starts_at' => $start,
                    ],
                    [
                        'workout_id' => $tmpl['workout_id'],
                        'trainer_id' => $tmpl['trainer_id'],
                        'location'   => $tmpl['location'],
                        'ends_at'    => $end,
                        'status'     => 'scheduled',
                    ]
                );

                // For today ($offset === 0) or tomorrow ($offset === 1), pre-book the morning session for members
                if (($offset === 0 && $idx === 1) || ($offset === 1 && $idx === 0)) {
                    foreach ($users as $member) {
                        SessionBooking::firstOrCreate(
                            [
                                'user_id'        => $member->id,
                                'gym_session_id' => $session->id,
                            ],
                            [
                                'status'     => 'booked',
                                'checked_in' => false,
                            ]
                        );
                    }
                }
            }
        }
    }
}

