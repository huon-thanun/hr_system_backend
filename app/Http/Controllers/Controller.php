<?php

namespace App\Http\Controllers;

abstract class Controller
{
    protected function success(string $message, mixed $data = null, int $status = 200)
    {
        return response()->json([
            'status' => $status,
            'message' => $message,
            'data' => $data,
        ], $status);
    }

    protected function error(int $status, string $message)
    {
        return response()->json([
            'status' => $status,
            'message' => $message,
        ], $status);
    }
}