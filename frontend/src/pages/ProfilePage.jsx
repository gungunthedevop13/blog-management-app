import { useState, useEffect, useMemo } from 'react';
import { updateProfileRequest } from '../api/authApi';
import { useAuth } from '../context/useAuth';
import '../components/shared.css';
import './ProfilePage.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

const ProfilePage = () => {
  const { user, updateUserInContext } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const existingAvatarUrl = user?.avatar ? `${API_ORIGIN}${user.avatar}` : null;

  const objectUrlPreview = useMemo(() => {
    if (!avatarFile) return null;
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  useEffect(() => {
    return () => {
      if (objectUrlPreview) URL.revokeObjectURL(objectUrlPreview);
    };
  }, [objectUrlPreview]);

  const preview = objectUrlPreview || existingAvatarUrl;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setSubmitting(true);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('bio', bio);
    if (avatarFile) formData.append('avatar', avatarFile);

    try {
      const { data } = await updateProfileRequest(formData);
      updateUserInContext(data.user);
      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update your profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container profile-page">
      <h1 className="profile-title">Your profile</h1>

      {error && <div className="form-error-banner">{error}</div>}
      {success && <div className="form-success-banner">Profile updated.</div>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="avatar">Avatar</label>
          <div className="profile-avatar-row">
            <div className="profile-avatar-preview">
              {preview ? (
                <img src={preview} alt="Avatar preview" />
              ) : (
                <span>{name.charAt(0).toUpperCase()}</span>
              )}
            </div>
            <input
              id="avatar"
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && setAvatarFile(e.target.files[0])}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        <div className="field">
          <label>Email</label>
          <input type="email" value={user?.email || ''} disabled />
          <p className="field-hint">Email cannot be changed.</p>
        </div>

        <div className="field">
          <label htmlFor="bio">Bio</label>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            maxLength={300}
            placeholder="A short line about yourself"
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
};

export default ProfilePage;