'use client';

import { memo } from 'react';
import { Save, X } from 'lucide-react';
import {
  COURSE_MAP,
  DEPT_MAP,
  YEAR_MAP,
  SEM_MAP,
} from '@/constants/profileMaps';

/**
 * ProfileEditMode Component
 * Shows profile form for editing
 */
const ProfileEditMode = memo(({
  form,
  onChange,
  onSave,
  onCancel,
  isSaving,
  error,
}) => {
  return (
    <div className="bg-white rounded-lg shadow-sm border p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Edit Profile</h2>

      <div className="space-y-5">
        {/* Full Name */}
        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-2">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            id="fullName"
            name="fullName"
            placeholder="Enter your full name"
            value={form.fullName}
            onChange={onChange}
            className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent"
          />
        </div>

        {/* Course */}
        <div>
          <label htmlFor="course" className="block text-sm font-medium text-gray-700 mb-2">
            Course <span className="text-red-500">*</span>
          </label>
          <select
            id="course"
            name="course"
            value={form.course}
            onChange={onChange}
            className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent"
          >
            <option value="">Select Course</option>
            {Object.entries(COURSE_MAP).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Department */}
        <div>
          <label htmlFor="department" className="block text-sm font-medium text-gray-700 mb-2">
            Department <span className="text-red-500">*</span>
          </label>
          <select
            id="department"
            name="department"
            value={form.department}
            onChange={onChange}
            className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent"
          >
            <option value="">Select Department</option>
            {Object.entries(DEPT_MAP).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Year and Semester in Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="year" className="block text-sm font-medium text-gray-700 mb-2">
              Year <span className="text-red-500">*</span>
            </label>
            <select
              id="year"
            name="year"
              value={form.year}
              onChange={onChange}
              className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent"
            >
              <option value="">Select Year</option>
              {Object.entries(YEAR_MAP).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="semester" className="block text-sm font-medium text-gray-700 mb-2">
              Semester <span className="text-red-500">*</span>
            </label>
            <select
              id="semester"
            name="semester"
              value={form.semester}
              onChange={onChange}
              className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent"
            >
              <option value="">Select Semester</option>
              {Object.entries(SEM_MAP).map(([key, label]) => (
                <option key={key} value={key}>
                  Semester {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Enrollment Number */}
        <div>
          <label htmlFor="enrollmentNumber" className="block text-sm font-medium text-gray-700 mb-2">
            Enrollment Number <span className="text-red-500">*</span>
          </label>
          <input
            id="enrollmentNumber"
            name="enrollmentNumber"
            placeholder="e.g. 2023EEB005"
            value={form.enrollmentNumber}
            onChange={onChange}
            className="w-full rounded-lg border border-gray-300 px-4 h-11 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8540] focus:border-transparent font-mono"
          />
        </div>

        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}

        {/* Buttons */}
        <div className="flex flex-wrap gap-3 pt-6 border-t">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium bg-[#2E8540] text-white hover:bg-[#256B33] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save Profile'}
          </button>

          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
});

ProfileEditMode.displayName = 'ProfileEditMode';

export default ProfileEditMode;
