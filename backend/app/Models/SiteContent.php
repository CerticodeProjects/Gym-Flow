<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteContent extends Model
{
    protected $fillable = [
        'page_key',
        'draft_json',
        'published_json',
        'published_at',
        'updated_by',
    ];

    protected $casts = [
        'draft_json' => 'array',
        'published_json' => 'array',
        'published_at' => 'datetime',
    ];
}
