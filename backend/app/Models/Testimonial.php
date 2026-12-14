<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Testimonial extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'handle',
        'role',
        'quote',
        'rating',
        'status',
        'avatar_text',
        'avatar_bg',
        'avatar_url',
        'verified_lifter',
    ];

    protected $casts = [
        'rating' => 'integer',
        'verified_lifter' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function resolveAvatarUrl(): ?string
    {
        if (! empty($this->avatar_url)) {
            return $this->avatar_url;
        }

        if ($this->user_id && $this->user && ! empty($this->user->photo_url)) {
            return $this->user->photo_url;
        }

        if (! empty($this->name)) {
            $exact = User::where('name', $this->name)
                ->whereNotNull('photo_url')
                ->value('photo_url');
            if ($exact) {
                return $exact;
            }

            $insensitive = User::whereRaw('LOWER(name) = ?', [strtolower(trim($this->name))])
                ->whereNotNull('photo_url')
                ->value('photo_url');
            if ($insensitive) {
                return $insensitive;
            }
        }

        return null;
    }

    public function toFrontendArray(): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'handle' => $this->handle,
            'role' => $this->role,
            'quote' => $this->quote,
            'rating' => (int) $this->rating,
            'status' => $this->status,
            'createdAt' => $this->created_at ? $this->created_at->format('Y-m-d') : date('Y-m-d'),
            'avatarText' => $this->avatar_text,
            'avatarBg' => $this->avatar_bg,
            'avatarUrl' => $this->resolveAvatarUrl(),
            'verifiedLifter' => (bool) $this->verified_lifter,
        ];
    }
}
