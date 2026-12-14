<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatbotLog extends Model
{
    protected $fillable = [
        'question',
        'topic',
        'asked_at',
    ];

    protected $casts = [
        'asked_at' => 'datetime',
    ];

    public function toFrontendArray(): array
    {
        $ts = $this->asked_at ?: $this->created_at;
        return [
            'id' => (string) $this->id,
            'question' => $this->question,
            'topic' => $this->topic,
            'askedAt' => $ts ? $ts->toIso8601String() : now()->toIso8601String(),
        ];
    }
}
