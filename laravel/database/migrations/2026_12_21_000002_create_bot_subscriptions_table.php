<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bot_subscriptions', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->foreignUuid('member')->references('id')->on('members')->cascadeOnDelete();
            $table->string('bot_unit', 64);
            $table->unsignedTinyInteger('bot_index');
            $table->unsignedBigInteger('starts_at');
            $table->unsignedBigInteger('expires_at');
            $table->unsignedBigInteger('amount');
            $table->index(['member', 'bot_unit', 'expires_at'], 'bot_subscription_active_lookup');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bot_subscriptions');
    }
};
