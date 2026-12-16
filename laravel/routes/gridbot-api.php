<?php
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use App\Events\OperationsUpdated;

Route::post('/operations/report',function(Request $request){
 $raw=$request->getContent();
 abort_if(strlen($raw)>16384,413);
 $path=storage_path('app/private/pool-public.pem');
 abort_unless(is_readable($path),503);
 $sig=base64_decode($request->header('X-Pool-Signature',''),true);
 abort_unless($sig && openssl_verify($raw,$sig,file_get_contents($path),OPENSSL_ALGO_SHA256)===1,403);
 $statuses=['Initializing','Connecting','Mining','Processing','Reward Received','Maintenance','Offline'];
 $messages=['Mining worker connected','Processing unit initialized','Computational task completed','Mining share accepted','Verified reward received','Network synchronized','Maintenance','Offline'];
 $data=json_decode($raw,true);
 abort_unless(is_array($data),422);
 $v=Validator::make($data,[
 'unit'=>'required|uuid','worker'=>'required|string|max:150',
 'revision'=>'required|integer|min:1','timestamp'=>'required|integer',
 'status'=>['required',Rule::in($statuses)],'event'=>['required',Rule::in($messages)],
 'reference'=>'required|string|max:160','activity'=>'required|string|max:80',
 'network'=>'required|string|max:60','uptime'=>'required|integer|min:0',
 'sol_s'=>'required|numeric|min:0|max:1000000000000000',
 'accepted_shares'=>'required|integer|min:0|max:9007199254740991',
 'zatoshis'=>'required|integer|min:0|max:2100000000000000'
 ])->validate();
 abort_if(abs(time()-$v['timestamp'])>60,422);
 $reward=$v['event']==='Verified reward received';
 abort_if($reward!==($v['zatoshis']>0)||$reward!==($v['status']==='Reward Received'),422);
 $changed=DB::transaction(function()use($v,$raw,$sig,$reward){
  $w=DB::table('mining_workers')->where(['unit'=>$v['unit'],'enabled'=>true])->lockForUpdate()->first();
  abort_unless($w&&$w->pool_worker===$v['worker'],403);
  if($v['revision']<=$w->revision){
   abort_unless(DB::table('mining_reports')->where(['unit'=>$w->unit,'revision'=>$v['revision']])->value('signed_body')===$raw,409);
   return false;
  }
  abort_if($v['revision']!=$w->revision+1,409);
  $report=DB::table('mining_reports')->insertGetId(['unit'=>$w->unit,'revision'=>$v['revision'],'signed_body'=>$raw,'signature'=>base64_encode($sig),'received_at'=>now()]);
  if($reward){
   abort_if(DB::table('mining_rewards')->where('reference',$v['reference'])->exists(),409);
   DB::table('mining_rewards')->insert(['reference'=>$v['reference'],'report_id'=>$report,'zatoshis'=>$v['zatoshis']]);
  }
  DB::table('mining_workers')->where('unit',$w->unit)->update(['revision'=>$v['revision']]);
  return true;
 });
 if($changed)event(new OperationsUpdated($v['unit'],(int)$v['revision']));
 return response()->noContent();
})->middleware('throttle:120,1');

