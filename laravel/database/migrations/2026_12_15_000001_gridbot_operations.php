<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up():void {
  Schema::create('mining_workers',function(Blueprint $t){
   $t->uuid('unit')->primary();
   $t->foreignId('user_id')->constrained();
   $t->string('pool_worker')->unique();
   $t->unsignedTinyInteger('level');
   $t->boolean('enabled')->default(false);
   $t->unsignedBigInteger('revision')->default(0);
  });
  Schema::create('mining_reports',function(Blueprint $t){
   $t->id();
   $t->foreignUuid('unit')->constrained('mining_workers','unit');
   $t->unsignedBigInteger('revision');
   $t->unique(['unit','revision']);
   $t->text('signed_body');
   $t->text('signature');
   $t->timestamp('received_at');
  });
  Schema::create('mining_rewards',function(Blueprint $t){
   $t->string('reference')->primary();
   $t->foreignId('report_id')->constrained('mining_reports');
   $t->unsignedBigInteger('zatoshis');
  });
 }
 public function down():void {
  foreach(['mining_rewards','mining_reports','mining_workers'] as $table)Schema::dropIfExists($table);
 }
};
