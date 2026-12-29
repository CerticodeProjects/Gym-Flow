<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('custom_workouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('client_id', 120);
            $table->string('title', 255);
            $table->string('slug', 255)->nullable();
            $table->string('category', 80)->default('Custom Routine');
            $table->string('difficulty', 40)->default('intermediate');
            $table->unsignedInteger('duration_minutes')->default(45);
            $table->unsignedInteger('calories')->default(300);
            $table->unsignedInteger('sets')->default(0);
            $table->unsignedInteger('reps')->default(10);
            $table->string('sets_reps', 120)->nullable();
            $table->text('description')->nullable();
            $table->string('equipment', 120)->nullable();
            $table->string('primary_muscle', 80)->nullable();
            $table->string('exercise_type', 40)->default('strength');
            $table->json('routine_exercises')->nullable();
            $table->boolean('is_archived')->default(false);
            $table->timestamp('client_created_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'client_id']);
            $table->index(['user_id', 'is_archived']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('custom_workouts');
    }
};

