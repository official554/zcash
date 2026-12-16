<?php
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\DB;
Route::get('/operations/{unit}',function(string $unit){
 abort_unless(!auth()->user()->is_admin,403,'Member account access required.');
 $worker=DB::table('mining_workers')->where(['unit'=>$unit,'user_id'=>auth()->id(),'enabled'=>true])->first();
 abort_unless($worker&&$worker->revision,404);
 $reports=DB::table('mining_reports')->where('unit',$unit)->where('revision','<=',$worker->revision);
 $events=(clone $reports)->orderByDesc('revision')->limit(12)->get()->map(function($r){
  $data=json_decode($r->signed_body,true);
  return ['sol_s'=>isset($data['sol_s'])?(float)$data['sol_s']:null,'at'=>$data['timestamp']*1000,'label'=>$data['event'],'reference'=>$data['reference'],'proof'=>$r->signed_body,'signature'=>$r->signature];
 });
 $last=json_decode($events->first()['proof'],true);
 $amount=(int)$reports->join('mining_rewards','report_id','=','mining_reports.id')->sum('zatoshis');
 return response()->json([
 'unit'=>$unit,'level'=>(int)$worker->level,'revision'=>(int)$worker->revision,
 'zec'=>sprintf('%d.%08d',intdiv($amount,100000000),$amount%100000000),
 'sol_s'=>isset($last['sol_s'])?(float)$last['sol_s']:null,
 'accepted_shares'=>isset($last['accepted_shares'])?(int)$last['accepted_shares']:null,
 'status'=>$last['status'],'network'=>$last['network'],'activity'=>$last['activity'],
 'uptime'=>$last['uptime'],'synced_at'=>gmdate('c',$last['timestamp']),'events'=>$events
 ])->header('Cache-Control','private, no-store');
})->whereUuid('unit')->middleware('auth');

