<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AdminOverviewController extends Controller
{
    /**
     * GET /api/v1/admin/overview
     * Returns real SQLite metrics, 7-day time series, and distributions for the Admin Dashboard.
     */
    public function index(): JsonResponse
    {
        $realUsers = User::with(['membership', 'progressEntries'])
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
            ->get();

        $totalLifters = $realUsers->count();
        $activeLifters = $realUsers->filter(fn ($u) => $u->membership?->status !== 'inactive')->count();
        $googleVerified = $realUsers->filter(fn ($u) => ! empty($u->google_id))->count();
        $today = Carbon::today();
        $joinedToday = $realUsers->filter(fn ($u) => $u->created_at && $u->created_at->isSameDay($today))->count();

        // Real 7-day cumulative lifter growth & daily activity across SQLite tables
        $growthDates = [];
        $growthCounts = [];
        $dailyBars = [];
        $weeklyEvents = 0;
        $todayEvents = 0;

        $hasProgress = Schema::hasTable('progress_entries');
        $hasBookings = Schema::hasTable('session_bookings');
        $hasTestimonials = Schema::hasTable('testimonials');
        $hasWorkouts = Schema::hasTable('workouts');
        $hasNutrition = Schema::hasTable('nutrition_entries');
        $hasWater = Schema::hasTable('water_intake_entries');
        $hasContacts = Schema::hasTable('contact_messages');
        $hasChatbotLogs = Schema::hasTable('chatbot_logs');

        for ($offset = 6; $offset >= 0; $offset--) {
            $day = Carbon::today()->subDays($offset);
            $dayEnd = $day->copy()->endOfDay();
            $dayStr = $day->toDateString();

            $growthDates[] = $day->format('M j');
            $growthCounts[] = $realUsers
                ->filter(fn ($u) => ! $u->created_at || $u->created_at->lte($dayEnd))
                ->count();

            $dayUsers = $realUsers->filter(fn ($u) => $u->created_at && $u->created_at->isSameDay($day))->count();
            $dayProgress = $hasProgress ? DB::table('progress_entries')->whereDate('created_at', $dayStr)->count() : 0;
            $dayBookings = $hasBookings ? DB::table('session_bookings')->whereDate('created_at', $dayStr)->count() : 0;
            $dayTestimonials = $hasTestimonials ? DB::table('testimonials')->whereDate('created_at', $dayStr)->count() : 0;
            $dayContacts = $hasContacts ? DB::table('contact_messages')->whereDate('created_at', $dayStr)->count() : 0;

            $dayTotal = $dayUsers + $dayProgress + $dayBookings + $dayTestimonials + $dayContacts;
            $dailyBars[] = $dayTotal;
            $weeklyEvents += $dayTotal;
            if ($offset === 0) {
                $todayEvents = $dayTotal;
            }
        }

        // Real review & star rating breakdown
        $testimonials = $hasTestimonials ? Testimonial::all() : collect();
        $reviewsTotal = $testimonials->count();
        $reviewsApproved = $testimonials->where('status', 'approved')->count();
        $reviewsPending = $testimonials->where('status', 'pending')->count();
        $reviewsRejected = $testimonials->where('status', 'rejected')->count();
        $avgRating = $reviewsTotal > 0 ? round((float) $testimonials->avg('rating'), 1) : 0.0;

        $ratingDistribution = [];
        for ($star = 1; $star <= 5; $star++) {
            $ratingDistribution[] = $testimonials->where('rating', $star)->count();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'lifters' => [
                    'total' => $totalLifters,
                    'active' => $activeLifters,
                    'google_verified' => $googleVerified,
                    'joined_today' => $joinedToday,
                    'growth_dates' => $growthDates,
                    'growth_counts' => $growthCounts,
                ],
                'activity' => [
                    'dates' => $growthDates,
                    'daily_bars' => $dailyBars,
                    'weekly_events' => $weeklyEvents,
                    'today_events' => $todayEvents,
                    'workouts_logged' => $hasProgress ? DB::table('progress_entries')->count() : 0,
                    'session_bookings' => $hasBookings ? DB::table('session_bookings')->count() : 0,
                    'catalog_workouts' => $hasWorkouts ? DB::table('workouts')->count() : 0,
                    'nutrition_entries' => $hasNutrition ? DB::table('nutrition_entries')->count() : 0,
                    'water_entries' => $hasWater ? DB::table('water_intake_entries')->count() : 0,
                ],
                'reviews' => [
                    'total' => $reviewsTotal,
                    'approved' => $reviewsApproved,
                    'pending' => $reviewsPending,
                    'rejected' => $reviewsRejected,
                    'avg_rating' => $avgRating,
                    'rating_distribution' => $ratingDistribution,
                ],
            ],
        ]);
    }
}
