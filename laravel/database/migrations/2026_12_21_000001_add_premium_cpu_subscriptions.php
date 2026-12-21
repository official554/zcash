<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('members', function (Blueprint $table): void {
            $table->unsignedTinyInteger('cpu_capacity')->default(50);
            $table->unsignedBigInteger('premium_until')->nullable();
            $table->unsignedTinyInteger('premium_capacity')->default(50);
        });

        Schema::table('requests', function (Blueprint $table): void {
            $table->unsignedSmallInteger('subscription_days')->nullable();
            $table->unsignedTinyInteger('subscription_capacity')->nullable();
        });

        Schema::create('premium_settings', function (Blueprint $table): void {
            $table->unsignedTinyInteger('id')->primary();
            $table->unsignedBigInteger('price')->default(0);
            $table->unsignedSmallInteger('duration_days')->default(30);
            $table->unsignedTinyInteger('capacity_limit')->default(100);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedBigInteger('updated_at')->default(0);
        });

        DB::table('premium_settings')->insert([
            'id' => 1,
            'price' => 0,
            'duration_days' => 30,
            'capacity_limit' => 100,
            'updated_by' => null,
            'updated_at' => 0,
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('premium_settings');

        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn(['subscription_days', 'subscription_capacity']);
        });

        Schema::table('members', function (Blueprint $table): void {
            $table->dropColumn(['cpu_capacity', 'premium_until', 'premium_capacity']);
        });
    }
};
