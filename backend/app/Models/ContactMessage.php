<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ContactMessage extends Model
{
    protected $fillable = [
        'name',
        'email',
        'category',
        'subject',
        'message',
        'status',
        'reply_text',
        'replied_at',
    ];

    protected $casts = [
        'replied_at' => 'datetime',
    ];

    public function toFrontendArray(): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'category' => $this->category,
            'subject' => $this->subject,
            'message' => $this->message,
            'date' => $this->created_at ? $this->created_at->format('Y-m-d H:i') : date('Y-m-d H:i'),
            'status' => $this->status,
            'replyText' => $this->reply_text,
            'repliedAt' => $this->replied_at ? $this->replied_at->format('Y-m-d H:i') : null,
        ];
    }
}
