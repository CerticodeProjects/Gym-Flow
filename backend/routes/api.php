<?php

use App\Http\Controllers\Admin\AdminAgentController;
use App\Http\Controllers\Admin\AdminAuthController;
use App\Http\Controllers\Admin\AdminOverviewController;
use App\Http\Controllers\Admin\AdminUsersController;
use App\Http\Controllers\Ai\ChatController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Member\AttendanceController;
use App\Http\Controllers\Member\CustomWorkoutsController;
use App\Http\Controllers\Member\PreferencesController;
use App\Http\Controllers\Member\ProfileController;
use App\Http\Controllers\Member\ProgressController;
use App\Http\Controllers\Member\SessionsController;
use App\Http\Controllers\Member\WorkoutsController;
use App\Http\Controllers\Member\WaterController;
use App\Http\Controllers\Member\NutritionController;
use App\Http\Controllers\ChatbotLogController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\SiteContentController;
use App\Http\Controllers\TestimonialController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — GymFlow v1
|--------------------------------------------------------------------------
| /api/v1/auth/*    — Public + authenticated auth endpoints
| /api/v1/admin/*   — Admin role only (stub — routing boundary exists)
| /api/v1/staff/*   — Staff role only (stub — routing boundary exists)
| /api/v1/member/*  — Member role only
| /api/v1/chat      — AI Coach Chat (Groq powered)
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function () {

    // ── Public Site Content (Published CMS Overrides) ────────────────────
    Route::get('/site-content', [SiteContentController::class, 'publicPublished']);

    // ── Public Testimonials (Approved SQLite rows only) ──────────────────
    Route::get('/testimonials', [TestimonialController::class, 'publicApproved']);
    Route::post('/testimonials', [TestimonialController::class, 'store']);

    // ── Public Contact Us & Website Chatbot Analytics ────────────────────
    Route::post('/contact', [ContactController::class, 'store']);
    Route::post('/chatbot/logs', [ChatbotLogController::class, 'store']);

    // ── AI Coach Chatbot ──────────────────────────────────────────────────
    Route::post('/chat', [ChatController::class, 'chat']);

    // ── Auth endpoints ───────────────────────────────────────────────────
    Route::prefix('auth')->group(function () {

        // Public
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/google', [AuthController::class, 'googleLogin']);
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);

        // Authenticated
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::post('/change-password', [AuthController::class, 'changePassword']);
        });
    });

    // ── Admin routes ──
    Route::post('/admin/login', [AdminAuthController::class, 'login']);

    Route::prefix('admin')
        ->middleware(['auth:sanctum', 'role:admin'])
        ->group(function () {
            Route::get('/', fn () => response()->json(['message' => 'Admin API v1']));
            Route::get('/me', [AdminAuthController::class, 'me']);
            Route::get('/overview', [AdminOverviewController::class, 'index']);
            Route::post('/logout', [AdminAuthController::class, 'logout']);
            Route::get('/users', [AdminUsersController::class, 'index']);
            Route::post('/users', [AdminUsersController::class, 'store']);
            Route::patch('/users/{id}/status', [AdminUsersController::class, 'updateStatus']);
            Route::delete('/users/{id}', [AdminUsersController::class, 'destroy']);
            Route::post('/agent', [AdminAgentController::class, 'handle']);
            Route::get('/contact', [ContactController::class, 'adminIndex']);
            Route::patch('/contact/{id}', [ContactController::class, 'adminUpdate']);
            Route::delete('/contact/{id}', [ContactController::class, 'adminDestroy']);
            Route::get('/chatbot-logs', [ChatbotLogController::class, 'adminIndex']);
            Route::get('/testimonials', [TestimonialController::class, 'adminIndex']);
            Route::post('/testimonials', [TestimonialController::class, 'adminStore']);
            Route::patch('/testimonials/{id}/status', [TestimonialController::class, 'adminUpdateStatus']);
            Route::delete('/testimonials/{id}', [TestimonialController::class, 'adminDestroy']);

            // ── Visual Content Management (Canva CMS) ─────────────────────
            Route::get('/cms', [SiteContentController::class, 'adminShow']);
            Route::put('/cms/draft', [SiteContentController::class, 'adminSaveDraft']);
            Route::post('/cms/publish', [SiteContentController::class, 'adminPublish']);
            Route::post('/cms/reset', [SiteContentController::class, 'adminReset']);
            Route::post('/cms/upload', [SiteContentController::class, 'adminUploadImage']);
        });

    // ── Staff routes (boundary stub) ────────────────────────────────────
    Route::prefix('staff')
        ->middleware(['auth:sanctum', 'role:staff'])
        ->group(function () {
            // v1.1: member CRUD, attendance logging
            Route::get('/', fn () => response()->json(['message' => 'Staff API v1']));
        });

    // ── Member routes ────────────────────────────────────────────────────
    Route::prefix('member')
        ->middleware(['auth:sanctum', 'role:member'])
        ->group(function () {

            // Profile
            Route::get('/profile', [ProfileController::class, 'show']);
            Route::patch('/profile', [ProfileController::class, 'update']);
            Route::delete('/profile', [ProfileController::class, 'destroy']);

            // Preferences
            Route::get('/preferences', [PreferencesController::class, 'show']);
            Route::patch('/preferences', [PreferencesController::class, 'update']);

            // Workouts catalog & per-user custom routines
            Route::get('/workouts', [WorkoutsController::class, 'index']);
            Route::get('/workouts/{id}', [WorkoutsController::class, 'show']);
            Route::get('/custom-workouts', [CustomWorkoutsController::class, 'index']);
            Route::post('/custom-workouts', [CustomWorkoutsController::class, 'store']);
            Route::patch('/custom-workouts/{clientId}/archive', [CustomWorkoutsController::class, 'toggleArchive']);
            Route::delete('/custom-workouts/{clientId}', [CustomWorkoutsController::class, 'destroy']);

            // Attendance (offline sync queue)
            Route::post('/attendance', [AttendanceController::class, 'store']);

            // Progress (offline sync queue)
            Route::post('/progress', [ProgressController::class, 'store']);
            Route::get('/progress', [ProgressController::class, 'index']);

            // Sessions
            Route::get('/sessions', [SessionsController::class, 'index']);
            Route::post('/sessions/{id}/book', [SessionsController::class, 'book']);
            Route::post('/sessions/{id}/cancel', [SessionsController::class, 'cancel']);

            // Water intake tracking
            Route::get('/water', [WaterController::class, 'index']);
            Route::post('/water', [WaterController::class, 'store']);

            // Nutrition & food logging
            Route::get('/nutrition', [NutritionController::class, 'index']);
            Route::post('/nutrition', [NutritionController::class, 'store']);
            Route::delete('/nutrition/{id}', [NutritionController::class, 'destroy']);
        });
});
