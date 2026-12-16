<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('email', 254);
            $table->unsignedBigInteger('created');
            $table->unsignedBigInteger('login');
            $table->unsignedInteger('version')->default(0);
            $table->json('portfolio');
        });

        Schema::create('audit', function (Blueprint $table): void {
            $table->bigIncrements('seq');
            $table->string('operation', 300)->unique();
            $table->string('actor', 254);
            $table->string('role', 20);
            $table->foreignUuid('member')->references('id')->on('members')->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->string('action', 100);
            $table->string('description', 800)->default('');
            $table->bigInteger('amount')->default(0);
            $table->string('ref', 100)->default('');
            $table->unsignedBigInteger('at');
            $table->boolean('notify')->default(false);
            $table->unique(['member', 'version'], 'audit_member_version_unique');
            $table->index(['notify', 'seq'], 'audit_notify_order');
        });

        Schema::create('movements', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->foreignUuid('member')->references('id')->on('members')->cascadeOnDelete();
            $table->string('operation', 300);
            $table->string('label', 180);
            $table->bigInteger('amount');
            $table->unsignedBigInteger('at');
            $table->foreign('operation')->references('operation')->on('audit')->cascadeOnDelete();
            $table->index(['member', 'id'], 'movement_member_order');
        });

        Schema::create('requests', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('member')->references('id')->on('members')->cascadeOnDelete();
            $table->string('kind', 20);
            $table->unsignedBigInteger('amount');
            $table->string('channel', 30);
            $table->string('note', 180)->default('');
            $table->string('receipt')->nullable();
            $table->string('status', 20)->default('pending');
            $table->unsignedBigInteger('created');
            $table->unsignedBigInteger('reviewed')->nullable();
            $table->string('reason', 240)->nullable();
            $table->index(['status', 'created'], 'request_queue');
            $table->index(['member', 'created'], 'request_member_order');
        });

        Schema::create('applications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('member')->references('id')->on('members')->cascadeOnDelete();
            $table->string('city', 80);
            $table->string('proposal', 800);
            $table->unsignedBigInteger('created');
            $table->index(['member', 'created'], 'application_member_order');
        });

        Schema::create('push_devices', function (Blueprint $table): void {
            $table->char('endpoint_hash', 64)->primary();
            $table->text('endpoint');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('created');
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_devices');
        Schema::dropIfExists('applications');
        Schema::dropIfExists('requests');
        Schema::dropIfExists('movements');
        Schema::dropIfExists('audit');
        Schema::dropIfExists('members');
    }
};
