"use client";

import { useEffect, useState } from "react";
import { useProfile, useUpdateProfile } from "@/hooks/useApi";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileCompletionBar from "@/components/profile/ProfileCompletionBar";
import ProfileMessages from "@/components/profile/ProfileMessages";
import ProfileDisplayMode from "@/components/profile/ProfileDisplayMode";
import ProfileEditMode from "@/components/profile/ProfileEditMode";
import {
  COURSE_MAP,
  DEPT_MAP,
  YEAR_MAP,
  SEM_MAP,
} from "@/constants/profileMaps";

export default function ProfilePage() {
  const { data: profileRes, isLoading, error: fetchError } = useProfile();
  const updateProfileMutation = useUpdateProfile();

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editing, setEditing] = useState(false);

  const [profileData, setProfileData] = useState({
    id: null,
    email: "",
    fullName: "",
    emailVerified: false,
    profileComplete: false,
    profile: null,
  });

  const [form, setForm] = useState({
    fullName: "",
    course: "",
    department: "",
    year: "",
    semester: "",
    enrollmentNumber: "",
  });

  const [originalForm, setOriginalForm] = useState({});

  useEffect(() => {
    if (profileRes?.data?.data) {
      const data = profileRes.data.data;
      let active = true;

      queueMicrotask(() => {
        if (!active) return;
        setProfileData(data);

        const mapped = {
          fullName: data.fullName || "",
          course: data.profile?.course || "",
          department: data.profile?.department || "",
          year: data.profile?.year || "",
          semester: data.profile?.semester || "",
          enrollmentNumber: data.profile?.enrollmentNumber || "",
        };
        setForm(mapped);
        setOriginalForm(mapped);
      });

      return () => { active = false; };
    }
  }, [profileRes]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const validateForm = () => {
    if (!form.fullName.trim()) {
      setError("Full name is required");
      return false;
    }
    if (form.fullName.trim().length < 3) {
      setError("Full name must be at least 3 characters");
      return false;
    }

    if (!form.course) {
      setError("Course is required");
      return false;
    }

    if (!form.department) {
      setError("Department is required");
      return false;
    }

    if (!form.year) {
      setError("Year is required");
      return false;
    }

    if (!form.semester) {
      setError("Semester is required");
      return false;
    }

    if (!form.enrollmentNumber.trim()) {
      setError("Enrollment number is required");
      return false;
    }
    if (form.enrollmentNumber.trim().length < 3) {
      setError("Enrollment number must be at least 3 characters");
      return false;
    }

    return true;
  };

  const saveProfile = async () => {
    if (!validateForm()) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      const res = await updateProfileMutation.mutateAsync({
        fullName: form.fullName.trim(),
        course: form.course,
        department: form.department,
        year: form.year,
        semester: form.semester,
        enrollmentNumber: form.enrollmentNumber.trim(),
      });

      if (res?.status === 200 && res?.data?.data) {
        const data = res.data.data;
        setProfileData(data);
        setOriginalForm({ ...form });
        setEditing(false);
        setSuccess("Profile updated successfully!");
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(res?.data?.message || "Failed to update profile");
      }
    } catch (err) {
      console.error("Save failed", err);
      setError("Failed to save profile. Please try again.");
    }
  };

  const cancelEdit = () => {
    setForm({ ...originalForm });
    setEditing(false);
    setError(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Navbar />
        <div className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 w-full">
          {/* Header Skeleton */}
          <div className="bg-white rounded-lg shadow-sm border p-6 sm:p-8 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 border border-gray-200 rounded-full bg-gray-100 animate-pulse"></div>
                <div className="space-y-2">
                  <div className="h-8 bg-gray-200 rounded w-48 animate-pulse"></div>
                  <div className="h-4 bg-gray-200 rounded w-56 animate-pulse"></div>
                </div>
              </div>
              <div className="h-8 bg-gray-200 rounded-full w-24 animate-pulse"></div>
            </div>
            <div className="h-4 bg-gray-200 rounded w-full animate-pulse"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4 mt-2 animate-pulse"></div>
          </div>

          {/* Profile Completion Bar Skeleton */}
          <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
            <div className="flex items-center justify-between mb-3">
              <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
              <div className="h-4 bg-gray-200 rounded w-12 animate-pulse"></div>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-gray-200 rounded-full w-2/3 animate-pulse"></div>
            </div>
          </div>

          {/* Profile Details Skeleton */}
          <div className="bg-white rounded-lg shadow-sm border p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="h-6 bg-gray-200 rounded w-40 animate-pulse"></div>
              <div className="h-10 bg-gray-200 rounded-lg w-24 animate-pulse"></div>
            </div>

            <div className="space-y-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i}>
                  <div className="h-4 bg-gray-200 rounded w-32 mb-2 animate-pulse"></div>
                  <div className="h-10 bg-gray-100 rounded-lg w-full animate-pulse"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const displayValue = (field, value) => {
    if (!value) return "Not set";
    switch (field) {
      case "course":
        return COURSE_MAP[value] || value;
      case "department":
        return DEPT_MAP[value] || value;
      case "year":
        return YEAR_MAP[value] || value;
      case "semester":
        return SEM_MAP[value] || value;
      default:
        return value;
    }
  };

  const getProfileCompletionPercentage = () => {
    const fields = [
      form.fullName,
      form.course,
      form.department,
      form.year,
      form.semester,
      form.enrollmentNumber,
    ];
    const filledFields = fields.filter((f) => f && f.toString().trim() !== "").length;
    return Math.round((filledFields / fields.length) * 100);
  };

  const completionPercentage = getProfileCompletionPercentage();

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />

      <div className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 w-full">
        {/* Header */}
        <ProfileHeader
          fullName={profileData.fullName}
          email={profileData.email}
          isProfileComplete={profileData.profileComplete}
        />

        {/* Messages */}
        <ProfileMessages error={(!editing && error) || (fetchError ? "Failed to load profile. Please try refreshing." : null)} success={success} />

        {/* Profile Completion Bar */}
        {completionPercentage < 100 && <ProfileCompletionBar completionPercentage={completionPercentage} />}

        {/* Profile Display Mode */}
        {!editing && (
          <ProfileDisplayMode
            form={form}
            email={profileData.email}
            onEditClick={() => {
              setEditing(true);
              setError(null);
            }}
            displayValue={displayValue}
          />
        )}

        {/* Profile Edit Mode */}
        {editing && (
          <ProfileEditMode
            form={form}
            onChange={handleChange}
            onSave={saveProfile}
            onCancel={cancelEdit}
            isSaving={updateProfileMutation.isPending}
            error={error}
          />
        )}
      </div>

      <Footer />
    </div>
  );
}

