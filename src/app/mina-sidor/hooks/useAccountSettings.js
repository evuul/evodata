// Persists account preferences and restores previous values on failed updates.
import { useState } from "react";
import { fetchAuthJson } from "@/lib/clientApi";
import { writeStoredString } from "@/lib/clientStorage";

export function useAccountSettings({
  token, email, changePassword, logout, router, translate, setError,
  setProfileIdentity, setIsTraderMode, isFounder, founderPublic, setFounderPublic,
}) {
  const [notificationsSaving, setNotificationsSaving] = useState(false);
  const [founderVisibilitySaving, setFounderVisibilitySaving] = useState(false);

  function onTraderModeChange(checked) {
    setIsTraderMode(checked);
    if (email) writeStoredString(`evodata.ui.traderMode:${email}`, checked ? "1" : "0");
  }

  const savePlayerAlertPreference = async (key, setValue, nextValue, previousValue) => {
    if (!token) return;
    setValue(Boolean(nextValue));
    try {
      setNotificationsSaving(true);
      const payload = await fetchAuthJson(token, "/api/user/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: Boolean(nextValue) }),
      });
      setValue(Boolean(payload?.notifications?.[key]));
    } catch (err) {
      setValue(Boolean(previousValue));
      setError(err?.message || translate("Kunde inte spara inställningen.", "Could not save setting."));
    } finally {
      setNotificationsSaving(false);
    }
  };

  const saveFounderVisibility = async (nextValue) => {
    if (!token || !isFounder) return;
    const previousValue = founderPublic;
    setFounderPublic(Boolean(nextValue));
    try {
      setFounderVisibilitySaving(true);
      const payload = await fetchAuthJson(token, "/api/user/founder-visibility", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visible: Boolean(nextValue) }),
      });
      setFounderPublic(Boolean(payload?.founderPublic));
    } catch (err) {
      setFounderPublic(previousValue);
      setError(err?.message || translate("Kunde inte spara Founder-inställningen.", "Could not save Founder setting."));
    } finally {
      setFounderVisibilitySaving(false);
    }
  };

  const handleSaveProfileSettings = async ({ firstName, lastName }) => {
    if (!token) throw new Error(translate("Inte inloggad.", "Not logged in."));
    const payload = await fetchAuthJson(token, "/api/user/account", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, lastName }),
    });
    setProfileIdentity((prev) => ({
      ...prev,
      firstName: payload?.user?.firstName ?? firstName,
      lastName: payload?.user?.lastName ?? lastName,
    }));
  };

  const handleChangePasswordSettings = async ({ currentPassword, newPassword }) => {
    if (!token) throw new Error(translate("Inte inloggad.", "Not logged in."));
    await changePassword({ token, currentPassword, newPassword });
  };

  const handleDeleteAccount = async ({ currentPassword, confirmation }) => {
    if (!token) throw new Error(translate("Inte inloggad.", "Not logged in."));
    await fetchAuthJson(token, "/api/user/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, confirmation }),
    });
    logout();
    router.push("/");
  };

  return {
    onTraderModeChange, savePlayerAlertPreference, notificationsSaving,
    saveFounderVisibility, founderVisibilitySaving, handleSaveProfileSettings,
    handleChangePasswordSettings, handleDeleteAccount,
  };
}
