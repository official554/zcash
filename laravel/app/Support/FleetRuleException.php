<?php

namespace App\Support;

use RuntimeException;

final class FleetRuleException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 400)
    {
        parent::__construct($message);
    }
}
