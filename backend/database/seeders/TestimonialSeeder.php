<?php

namespace Database\Seeders;

use App\Models\Testimonial;
use Illuminate\Database\Seeder;

class TestimonialSeeder extends Seeder
{
    public function run(): void
    {
        if (Testimonial::count() > 0) {
            return;
        }

        $initialApproved = [
            [
                'name' => 'Marcus Vance',
                'handle' => '@marcus_lifts',
                'role' => 'Competitive Powerlifter',
                'quote' => "The voice coach during rest periods is insane. I don't have to keep staring at my phone between heavy deadlift sets anymore.",
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'ML',
                'avatar_bg' => 'linear-gradient(135deg, #3f3f46, #18181b)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'DIY Lifters Community',
                'handle' => '@DIYLifters',
                'role' => 'Fitness Content Creator',
                'quote' => 'Have you heard of GymFlow? The team has lovingly put together a collection of progressive overload routines and an AI coach that actually understands hypertrophy.',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'DL',
                'avatar_bg' => 'linear-gradient(135deg, #52525b, #27272a)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'Shad S.',
                'handle' => '@shad_gym',
                'role' => 'Hypertrophy Coach',
                'quote' => 'Everything about this is next level: the workout catalog, the automated split balance, and the dynamic volume graphs.',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'SG',
                'avatar_bg' => 'linear-gradient(135deg, #71717a, #3f3f46)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'Alex Rossi',
                'handle' => '@alex_irondev',
                'role' => 'Full-Stack Developer & Lifter',
                'quote' => 'Switched from a spreadsheet to GymFlow 3 months ago. Hit a new 140kg bench PR last week. The volume load curve tracking is unmatched.',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'AI',
                'avatar_bg' => 'linear-gradient(135deg, #a1a1aa, #52525b)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'Rohan Sharma',
                'handle' => '@irohandev',
                'role' => 'Gym Enthusiast',
                'quote' => 'Got to know about GymFlow and its just wow, the workout generator and streak systems are incredibly well designed! Really loved the overall feel and quality.',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'IR',
                'avatar_bg' => 'linear-gradient(135deg, #52525b, #18181b)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'Greg Peterson',
                'handle' => '@greglifts_',
                'role' => 'Bodybuilder',
                'quote' => 'GymFlow: A stellar training companion to make your workout logs and recovery shine ✨',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'GL',
                'avatar_bg' => 'linear-gradient(135deg, #3f3f46, #27272a)',
                'verified_lifter' => true,
            ],
            [
                'name' => 'Chloe Squats',
                'handle' => '@chloe_squats',
                'role' => 'Powerlifting Athlete',
                'quote' => 'The 1RM curve calculations are shockingly accurate. Predicted my squat max to the exact kilo without risking injury.',
                'rating' => 5,
                'status' => 'approved',
                'avatar_text' => 'CS',
                'avatar_bg' => 'linear-gradient(135deg, #a1a1aa, #71717a)',
                'verified_lifter' => true,
            ],
        ];

        foreach ($initialApproved as $item) {
            Testimonial::create($item);
        }
    }
}
