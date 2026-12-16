<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

final class MakeFleetAdmin extends Command
{
    protected $signature = 'fleet:make-admin {email}';

    protected $description = 'Grant fleet administration access to an existing account';

    public function handle(): int
    {
        $user = User::query()->where('email', $this->argument('email'))->first();

        if (! $user) {
            $this->error('No account exists for that email address.');

            return self::FAILURE;
        }

        $user->forceFill(['is_admin' => true])->save();
        $this->info('Fleet administrator access granted.');

        return self::SUCCESS;
    }
}
