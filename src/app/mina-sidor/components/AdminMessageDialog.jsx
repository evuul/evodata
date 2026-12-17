// Composes a private message to a selected account.

import {
  Dialog,
  DialogTitle,
  DialogContent,
  Stack,
  Typography,
  TextField,
  DialogActions,
  Button,
} from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";

export default function AdminMessageDialog({
    adminPmDialogOpen, setAdminPmDialogOpen, translate, adminPmRecipient,
    adminPmToEmail, setAdminPmToEmail, adminPmSubject, setAdminPmSubject,
    adminPmMessage, setAdminPmMessage, adminPmStatus, applyAdminDonationTemplate,
    sendAdminPm, adminPmSending,
  }) {
    return (
        <Dialog
            open={Boolean(adminPmDialogOpen)}
            onClose={() => setAdminPmDialogOpen?.(false)}
            fullWidth
            maxWidth="sm"
            PaperProps={{
                sx: {
                    background: "rgba(15,23,42,0.96)",
                    border: "1px solid rgba(148,163,184,0.2)",
                },
            }}
        >
            <DialogTitle sx={{ color: "#f8fafc", fontWeight: 900 }}>
                {translate("Skicka personligt meddelande", "Send personal message")}
            </DialogTitle>
            <DialogContent sx={{ pt: 1 }}>
                <Stack spacing={1.2}>
                    <Typography sx={{ color: "rgba(226,232,240,0.78)", fontSize: "0.88rem" }}>
                        {translate("Mottagare (måste vara registrerad användare)", "Recipient (must be a registered user)")}: {adminPmRecipient?.email || "—"}
                    </Typography>
                    <TextField
                        label={translate("E-post att skicka till", "Email to send to")}
                        value={adminPmToEmail || ""}
                        onChange={(e) => setAdminPmToEmail?.(e.target.value)}
                        fullWidth
                        InputLabelProps={{ sx: { color: "rgba(226,232,240,0.75)" } }}
                        InputProps={{ sx: { color: "#f8fafc" } }}
                        sx={{
                            "& .MuiOutlinedInput-root": {
                                backgroundColor: "rgba(2,6,23,0.15)",
                                borderRadius: "12px",
                                "& fieldset": { borderColor: "rgba(148,163,184,0.25)" },
                                "&:hover fieldset": { borderColor: "rgba(148,163,184,0.4)" },
                                "&.Mui-focused fieldset": { borderColor: "rgba(56,189,248,0.55)" },
                            },
                        }}
                    />
                    <TextField
                        label={translate("Ämne", "Subject")}
                        value={adminPmSubject}
                        onChange={(e) => setAdminPmSubject?.(e.target.value)}
                        fullWidth
                        InputLabelProps={{ sx: { color: "rgba(226,232,240,0.75)" } }}
                        InputProps={{ sx: { color: "#f8fafc" } }}
                        sx={{
                            "& .MuiOutlinedInput-root": {
                                backgroundColor: "rgba(2,6,23,0.15)",
                                borderRadius: "12px",
                                "& fieldset": { borderColor: "rgba(148,163,184,0.25)" },
                                "&:hover fieldset": { borderColor: "rgba(148,163,184,0.4)" },
                                "&.Mui-focused fieldset": { borderColor: "rgba(56,189,248,0.55)" },
                            },
                        }}
                    />
                    <TextField
                        label={translate("Meddelande", "Message")}
                        value={adminPmMessage}
                        onChange={(e) => setAdminPmMessage?.(e.target.value)}
                        fullWidth
                        multiline
                        minRows={5}
                        InputLabelProps={{ sx: { color: "rgba(226,232,240,0.75)" } }}
                        InputProps={{ sx: { color: "#f8fafc" } }}
                        sx={{
                            "& .MuiOutlinedInput-root": {
                                backgroundColor: "rgba(2,6,23,0.15)",
                                borderRadius: "12px",
                                "& fieldset": { borderColor: "rgba(148,163,184,0.25)" },
                                "&:hover fieldset": { borderColor: "rgba(148,163,184,0.4)" },
                                "&.Mui-focused fieldset": { borderColor: "rgba(56,189,248,0.55)" },
                            },
                        }}
                    />
                    {adminPmStatus ? (
                        <Typography
                            sx={{
                                color: adminPmStatus.toLowerCase().includes("skickat") ? "#86efac" : statusColors.warning,
                                fontSize: "0.85rem",
                            }}
                        >
                            {adminPmStatus}
                        </Typography>
                    ) : null}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.4, pb: 2 }}>
                <Button
                    variant="outlined"
                    onClick={() => setAdminPmDialogOpen?.(false)}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(148,163,184,0.35)",
                        color: "#e2e8f0",
                    }}
                >
                    {translate("Stäng", "Close")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={() => applyAdminDonationTemplate?.()}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(34,197,94,0.45)",
                        color: "#bbf7d0",
                        "&:hover": {
                            borderColor: "rgba(34,197,94,0.7)",
                            backgroundColor: "rgba(34,197,94,0.08)",
                        },
                    }}
                >
                    {translate("Ladda tackmall", "Load thank-you template")}
                </Button>
                <Button
                    variant="contained"
                    onClick={() => sendAdminPm?.()}
                    disabled={Boolean(adminPmSending)}
                    sx={{
                        textTransform: "none",
                        background: "linear-gradient(135deg, rgba(56,189,248,0.55), rgba(59,130,246,0.55))",
                        border: "1px solid rgba(191,219,254,0.28)",
                    }}
                >
                    {adminPmSending
                        ? translate("Skickar...", "Sending...")
                        : translate("Skicka meddelande", "Send message")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
