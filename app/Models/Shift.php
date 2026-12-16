<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Shift extends Model
{
    protected $fillable = ['name', 'start_time', 'end_time', 'late_after', 'work_days', 'day_overrides'];

    protected function casts(): array
    {
        return ['work_days' => 'array', 'day_overrides' => 'array'];    
    }

    public function hoursFor(\Carbon\CarbonInterface $date): ?array
    {
        $day = $date->dayOfWeekIso; // 1=ចន្ទ ... 7=អាទិត្យ

        if (! in_array($day, $this->work_days ?? [])) {
            return null; // មិនមែនថ្ងៃធ្វើការ
        }

        $o = $this->day_overrides[$day] ?? [];

        return [
            'start_time' => $o['start_time'] ?? substr($this->start_time, 0, 5),
            'end_time' => $o['end_time'] ?? substr($this->end_time, 0, 5),
            'late_after' => $o['late_after'] ?? substr($this->late_after, 0, 5),
        ];
    }
}