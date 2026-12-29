<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomWorkout extends Model
{
    protected $fillable = [
        'user_id',
        'client_id',
        'title',
        'slug',
        'category',
        'difficulty',
        'duration_minutes',
        'calories',
        'sets',
        'reps',
        'sets_reps',
        'description',
        'equipment',
        'primary_muscle',
        'exercise_type',
        'routine_exercises',
        'is_archived',
        'client_created_at',
    ];

    protected $casts = [
        'duration_minutes'  => 'integer',
        'calories'          => 'integer',
        'sets'              => 'integer',
        'reps'              => 'integer',
        'routine_exercises' => 'array',
        'is_archived'       => 'boolean',
        'client_created_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toFrontendArray(): array
    {
        return [
            'id'                    => $this->client_id,
            'title'                 => $this->title,
            'slug'                  => $this->slug ?: $this->client_id,
            'category'              => $this->category ?: 'Custom Routine',
            'difficulty'            => $this->difficulty ?: 'intermediate',
            'source'                => 'local',
            'duration_minutes'      => (int) $this->duration_minutes,
            'calories'              => (int) $this->calories,
            'sets'                  => (int) $this->sets,
            'reps'                  => (int) $this->reps,
            'sets_reps'             => $this->sets_reps,
            'image_url'             => '',
            'description'           => $this->description ?? '',
            'equipment'             => $this->equipment,
            'primaryMuscle'         => $this->primary_muscle ?: $this->category,
            'secondaryMuscles'      => [],
            'exerciseType'          => $this->exercise_type ?: 'strength',
            'completion_percentage' => 0,
            'is_favorite'           => false,
            'isCustomRoutine'       => true,
            'is_archived'           => (bool) $this->is_archived,
            'routineExercises'      => is_array($this->routine_exercises) ? $this->routine_exercises : [],
            'created_at'            => ($this->client_created_at ?? $this->created_at)?->toIso8601String(),
        ];
    }
}

