<?php
namespace App\Events;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
final class OperationsUpdated implements ShouldBroadcastNow {
 public function __construct(public string $unit, public int $revision){}
 public function broadcastOn():array{return [new PrivateChannel('operations.'.$this->unit)];}
 public function broadcastAs():string{return 'operations.updated';}
}
