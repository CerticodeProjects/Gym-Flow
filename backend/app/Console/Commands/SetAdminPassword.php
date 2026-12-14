<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class SetAdminPassword extends Command
{
    protected $signature = 'admin:password
                            {--email=admin@gymflow.test : Administrator email address}
                            {--password= : New password (min 8 characters)}';

    protected $description = 'Securely rotate the GymFlow administrator password and revoke old admin tokens';

    public function handle(): int
    {
        $email = trim((string) $this->option('email'));
        $user = User::where('email', $email)->where('role', 'admin')->first();

        if (! $user) {
            $this->error("No administrator account found with email '{$email}'.");
            return self::FAILURE;
        }

        $password = (string) ($this->option('password') ?? '');
        if ($password === '') {
            $password = (string) $this->secret('Enter new admin password (min 8 characters)');
            $confirm = (string) $this->secret('Confirm new admin password');
            if ($password !== $confirm) {
                $this->error('Passwords do not match.');
                return self::FAILURE;
            }
        }

        if (strlen($password) < 8) {
            $this->error('Password must be at least 8 characters long.');
            return self::FAILURE;
        }

        $user->password = Hash::make($password);
        $user->must_change_password = false;
        $user->save();

        // Invalidate existing admin tokens so active sessions re-authenticate with the new password
        $user->tokens()->where('name', 'admin-console')->delete();

        $this->info("Password updated for {$user->email}. Existing admin console tokens were revoked.");
        return self::SUCCESS;
    }
}
