<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('push_devices', function (Blueprint $table): void {
            $table->text('p256dh')->nullable();
            $table->text('auth')->nullable();
            $table->string('content_encoding', 20)->default('aes128gcm');
        });

        Schema::create('push_credit_events', function (Blueprint $table): void {
            $table->char('event_key', 64)->primary();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('amount');
            $table->unsignedInteger('count');
            $table->timestamp('created_at');
            $table->timestamp('sent_at')->nullable();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $table->index(['user_id', 'sent_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_credit_events');

        Schema::table('push_devices', function (Blueprint $table): void {
            $table->dropColumn(['p256dh', 'auth', 'content_encoding']);
        });
    }
};
