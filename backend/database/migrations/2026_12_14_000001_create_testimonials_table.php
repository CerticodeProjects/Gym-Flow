<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('testimonials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('handle');
            $table->string('role')->default('GymFlow Lifter');
            $table->text('quote');
            $table->unsignedTinyInteger('rating')->default(5);
            $table->string('status')->default('pending'); // pending | approved | rejected
            $table->string('avatar_text', 8)->default('GF');
            $table->string('avatar_bg')->default('linear-gradient(135deg, #3f3f46, #18181b)');
            $table->boolean('verified_lifter')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('testimonials');
    }
};
