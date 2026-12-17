// Switches between buyback views on mobile and desktop.

import { Box, ToggleButtonGroup, ToggleButton } from "@mui/material";

const SUB_VIEWS = [
  { value: 'overview', labelSv: 'Översikt', labelEn: 'Overview' },
  { value: 'ownership', labelSv: 'Evolutions ägande', labelEn: "Evolution's ownership" },
  { value: 'total', labelSv: 'Totala aktier', labelEn: 'Total shares' },
  { value: 'pool', labelSv: 'Aktiepool', labelEn: 'Share pool' },
  { value: 'freeFloat', labelSv: 'Free float', labelEn: 'Free float' },
  { value: 'history', labelSv: 'Återköpshistorik', labelEn: 'Buyback history' },
  { value: 'returns', labelSv: 'Återinvestering', labelEn: 'Capital returns' },
];

export default function BuybackNavigation({ isMobile, subView, setSubView, translate }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1.5 }}>
      {isMobile ? (
        <Box
          sx={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 0.8,
          }}
        >
          {SUB_VIEWS.map((opt) => {
            const active = subView === opt.value;
            return (
              <Box
                key={opt.value}
                role="button"
                tabIndex={0}
                onClick={() => setSubView(opt.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSubView(opt.value);
                  }
                }}
                sx={{
                  textAlign: 'center',
                  px: 1.2,
                  py: 1,
                  borderRadius: '12px',
                  border: active ? '1px solid rgba(56,189,248,0.55)' : '1px solid rgba(148,163,184,0.2)',
                  background: active
                    ? 'linear-gradient(135deg, rgba(56,189,248,0.25), rgba(15,23,42,0.55))'
                    : 'rgba(15,23,42,0.38)',
                  color: active ? '#f8fafc' : 'rgba(226,232,240,0.78)',
                  fontSize: '0.88rem',
                  fontWeight: active ? 700 : 600,
                  lineHeight: 1.2,
                  minHeight: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                  '&:active': { transform: 'scale(0.99)' },
                }}
              >
                {translate(opt.labelSv, opt.labelEn)}
              </Box>
            );
          })}
        </Box>
      ) : (
        <ToggleButtonGroup
          value={subView}
          exclusive
          onChange={(_e, v) => v && setSubView(v)}
          size="small"
          sx={{ backgroundColor: 'rgba(148,163,184,0.12)', borderRadius: '999px', p: 0.5, flexWrap: 'wrap' }}
        >
          {SUB_VIEWS.map((opt) => (
            <ToggleButton
              key={opt.value}
              value={opt.value}
              sx={{
                textTransform: 'none',
                color: 'rgba(226,232,240,0.75)',
                border: 0,
                borderRadius: '999px!important',
                px: { xs: 1.6, md: 2.2 },
                py: 0.6,
                '&.Mui-selected': { color: '#f8fafc', backgroundColor: 'rgba(56,189,248,0.28)' },
              }}
            >
              {translate(opt.labelSv, opt.labelEn)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
    </Box>
  );
}
