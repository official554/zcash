<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->string('qr_image')->nullable();
            $table->boolean('qr_required')->default(false);
            $table->boolean('confirmed')->default(false);
            $table->unsignedBigInteger('confirmed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn(['qr_image', 'qr_required', 'confirmed', 'confirmed_at']);
        });
    }
};
