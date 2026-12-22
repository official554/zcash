<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payment_qr_codes')) {
            return;
        }

        Schema::create('payment_qr_codes', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('name', 80);
            $table->string('image');
            $table->boolean('active')->default(true);
            $table->string('operation', 300)->unique();
            $table->foreignUuid('created_by')->references('id')->on('users')->cascadeOnDelete();
            $table->foreignUuid('updated_by')->nullable()->references('id')->on('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['active', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_qr_codes');
    }
};
