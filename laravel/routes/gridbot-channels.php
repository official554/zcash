<?php
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
Broadcast::channel('operations.{unit}', fn($user,$unit)=>!$user->is_admin&&DB::table('mining_workers')->where(['unit'=>$unit,'user_id'=>$user->getAuthIdentifier(),'enabled'=>true])->exists());
