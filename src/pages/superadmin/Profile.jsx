import React, { useState, useEffect, useRef } from "react";
import { User, Mail, Phone, MapPin, Briefcase, Calendar, Edit2, Save, Camera, X, Upload } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";
import { toast } from "react-toastify";
import "../../styles/superadmin.css";
import "react-toastify/dist/ReactToastify.css";

export default function Profile() {
  const { user, getUserById, uploadProfilePicture, updateProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    location: "", position: "", department: "", joinDate: "",
    profileUrl: null, bio: "Welcome to your profile",
  });

  useEffect(() => {
    const fetchUser = async () => {
      const res = await getUserById(user?.userId);
      if (res?.success && res?.data) {
        const d = res.data;
        setProfile({
          firstName: d.FirstName ?? "",
          lastName: d.LastName ?? "",
          email: d.Email ?? "",
          phone: d.PhoneNumber ?? "",
          location: d.Loaction ?? "—",
          position: d.RoleName ?? "—",
          department: d.DesignationName ?? "—",
          profileUrl: d.ProfileUrl ?? null,
          joinDate: d.JoinDate
            ? new Date(d.JoinDate).toLocaleDateString()
            : d.CreatedOn
              ? new Date(d.CreatedOn).toLocaleDateString()
              : "—",
          bio: "Welcome to your profile",
        });
      }
      setLoading(false);
    };
    fetchUser();
  }, [user?.userId]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Please select an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { alert("File size must be less than 5MB."); return; }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);

    const res = await uploadProfilePicture(
      selectedFile,
      user?.userId
    );

    if (res.success && res.data?.profileUrl) {
      setProfile((prev) => ({
        ...prev,
        profileUrl: res.data.profileUrl,
      }));

      toast.success("Profile picture updated successfully!");
      setSelectedFile(null);
      setPreviewUrl(null);
    } else {
      toast.error(res.message || "Upload failed.");
    }

    setUploading(false);
  };

  const handleCancelUpload = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSave = async () => {
    const res = await updateProfile(user?.userId, {
      FirstName: profile.firstName,
      LastName: profile.lastName,
      PhoneNumber: profile.phone,
    });

    if (res.success) {
      toast.success("Profile updated successfully!");
      setIsEditing(false);
    } else {
      toast.error(res.message || "Failed to update profile.");
    }
  };
  const getFullName = () => `${profile.firstName} ${profile.lastName}`.trim() || "—";
  const getInitials = () => {
    const f = profile.firstName?.[0] ?? "";
    const l = profile.lastName?.[0] ?? "";
    return (f + l).toUpperCase() || "U";
  };

  const currentImage = previewUrl || profile.profileUrl;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="sa-spinner w-10 h-10 border-4" />
      </div>
    );
  }

  return (
    <div className="sa-page">
      {/* Header */}
      <div className="sa-head mb-6">
        <div>
          <h1 className="sa-title">Profile</h1>
          <p className="sa-sub">Manage your account information</p>
        </div>
        <button
          onClick={() => isEditing ? handleSave() : setIsEditing(true)}
          className="sa-btn sa-btn--primary"
        >
          {isEditing ? <Save size={16} /> : <Edit2 size={16} />}
          {isEditing ? "Save Changes" : "Edit Profile"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">

        {/* ── Profile Card ── */}
        <div className="lg:col-span-1 min-w-0">
          <div className="sa-card p-6 sm:p-8 text-center">

            {/* Avatar */}
            <div className="relative w-28 h-28 mx-auto mb-4">
              <div className="sa-avatar w-28 h-28 rounded-full flex items-center justify-center overflow-hidden">
                {currentImage ? (
                  <img src={currentImage} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-5xl">{getInitials()}</span>
                )}
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="sa-avatar-btn absolute bottom-0 right-0 w-9 h-9 rounded-full flex items-center justify-center"
                title="Change profile picture"
                aria-label="Change profile picture"
              >
                <Camera size={16} />
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </div>

            {/* Upload Actions */}
            {selectedFile && (
              <div className="sa-upload-box mb-4 p-3">
                <p className="text-xs sa-muted mb-2 truncate">{selectedFile.name}</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  <button onClick={handleUpload} disabled={uploading}
                    className="sa-btn sa-btn--primary sa-btn--sm">
                    <Upload size={13} />
                    {uploading ? "Uploading..." : "Upload"}
                  </button>
                  <button onClick={handleCancelUpload}
                    className="sa-btn sa-btn--secondary sa-btn--sm">
                    <X size={13} /> Cancel
                  </button>
                </div>
              </div>
            )}

            <h2 className="sa-name mb-1">{getFullName()}</h2>
            <p className="sa-muted text-sm mb-4">{profile.position}</p>
            <div className="sa-meta-row px-4 py-3">
              <div className="flex items-center justify-center gap-2 text-sm">
                <Calendar size={15} />
                <span>Joined {profile.joinDate || "—"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Profile Details ── */}
        <div className="lg:col-span-2 min-w-0">
          <div className="sa-card p-5 sm:p-6">
            <h3 className="sa-card-title mb-5">Personal information</h3>

            {/* Row 1: First Name + Last Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="min-w-0">
                <label className="sa-label">
                  <User size={14} /> First name
                </label>
                {isEditing ? (
                  <input type="text" value={profile.firstName}
                    onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    className="sa-input" />
                ) : (
                  <p className="sa-readonly">{profile.firstName || "—"}</p>
                )}
              </div>
              <div className="min-w-0">
                <label className="sa-label">
                  <User size={14} /> Last name
                </label>
                {isEditing ? (
                  <input type="text" value={profile.lastName}
                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    className="sa-input" />
                ) : (
                  <p className="sa-readonly">{profile.lastName || "—"}</p>
                )}
              </div>
            </div>

            {/* Row 2: Email + Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="min-w-0">
                <label className="sa-label">
                  <Mail size={14} /> Email address
                </label>
                <p className="sa-readonly truncate">{profile.email || "—"}</p>
              </div>
              <div className="min-w-0">
                <label className="sa-label">
                  <Phone size={14} /> Phone number
                </label>
                {isEditing ? (
                  <input type="tel" value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="sa-input" />
                ) : (
                  <p className="sa-readonly sa-num">{profile.phone || "—"}</p>
                )}
              </div>
            </div>

            {/* Row 3: Position + Designation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="min-w-0">
                <label className="sa-label">
                  <Briefcase size={14} /> Position
                </label>
                <p className="sa-readonly">{profile.position || "—"}</p>
              </div>
              <div className="min-w-0">
                <label className="sa-label">
                  <Briefcase size={14} /> Designation
                </label>
                <p className="sa-readonly">{profile.department || "—"}</p>
              </div>
            </div>

            {/* Row 4: Location + Join Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label className="sa-label">
                  <MapPin size={14} /> Location
                </label>
                <p className="sa-readonly">{profile.location || "—"}</p>
              </div>
              <div className="min-w-0">
                <label className="sa-label">
                  <Calendar size={14} /> Join date
                </label>
                <p className="sa-readonly sa-num">{profile.joinDate || "—"}</p>
              </div>
            </div>

          </div>

          {/* Bio */}
          {/* <div className="sa-card p-5 sm:p-6 mt-6">
            <h3 className="sa-card-title mb-4">Bio</h3>
            {isEditing ? (
              <textarea value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                rows="4"
                className="sa-input" />
            ) : (
              <p className="sa-muted">{profile.bio || "—"}</p>
            )}
          </div> */}
        </div>

      </div>
    </div>
  );
}