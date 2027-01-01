import React, { useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  SwitchCamera,
  Video,
} from 'lucide-react';
import { Button } from '../../ui/index.js';
import { CALIBRATION_CONTROLS } from './tryOnCatalog.js';

export function TryOnControls({
  isCameraActive,
  isInitializing,
  canSwitchCamera,
  isModelReady,
  calibration,
  onStartCamera,
  onStopCamera,
  onSwitchCamera,
  onTakePhoto,
  onResetPosition,
  onCalibrationChange,
}) {
  const [calibrationOpen, setCalibrationOpen] = useState(false);

  return (
    <div className="space-y-4">
      {/* Primary Action Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {!isCameraActive ? (
          <Button
            variant="gold"
            size="md"
            loading={isInitializing}
            onClick={onStartCamera}
            className="w-full whitespace-nowrap sm:w-auto sm:flex-1 sm:min-w-[190px]"
          >
            <Video size={17} />
            {isInitializing ? 'Starting Camera...' : 'Start Virtual Try-On'}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="md"
            onClick={onStopCamera}
            className="w-full whitespace-nowrap sm:w-auto border-red-200 text-red-700 hover:bg-red-50 hover:border-red-300"
          >
            <CameraOff size={17} />
            Stop Camera
          </Button>
        )}

        {canSwitchCamera && (
          <Button
            variant="outline"
            size="md"
            disabled={!isCameraActive || isInitializing}
            onClick={onSwitchCamera}
            title="Switch between front and back camera"
          >
            <SwitchCamera size={17} />
            <span className="hidden sm:inline">Switch Camera</span>
          </Button>
        )}

        <Button
          variant="primary"
          size="md"
          disabled={!isCameraActive || !isModelReady}
          onClick={onTakePhoto}
        >
          <Camera size={17} />
          Take Photo
        </Button>

        <Button
          variant="outline"
          size="md"
          onClick={onResetPosition}
          title="Reset calibration and re-center glasses"
        >
          <RotateCcw size={16} />
          Reset Position
        </Button>
      </div>

      {/* Adjustable Fit Calibration */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
        <button
          type="button"
          onClick={() => setCalibrationOpen((prev) => !prev)}
          aria-expanded={calibrationOpen}
          className="flex w-full min-h-[46px] items-center justify-between px-4 py-2.5 text-left text-sm font-semibold text-[#14213D] cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-[#C9A227]" />
            Fine-Tune Fit &amp; Calibration
          </span>
          <ChevronDown
            size={17}
            className={`text-[#4B5563] transition-transform duration-200 ${
              calibrationOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {calibrationOpen && (
          <div className="border-t border-[#E5E7EB] px-4 py-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {CALIBRATION_CONTROLS.map((ctrl) => {
                const value = calibration[ctrl.key] ?? 0;
                return (
                  <label key={ctrl.key} className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#14213D]">{ctrl.label}</span>
                      <span className="font-mono font-semibold text-[#4B5563]">
                        {ctrl.format(value)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={value}
                      onChange={(e) =>
                        onCalibrationChange(ctrl.key, parseFloat(e.target.value))
                      }
                      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E5E7EB] accent-[#14213D]"
                    />
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-[#4B5563]">
              Adjust horizontal, vertical, depth, scale, tilt, and bridge alignment in real time without restarting tracking.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
