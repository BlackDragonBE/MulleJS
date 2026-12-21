# Corrections for the Whisper output of tools/transcribe_miel2.py: (regex, replacement), applied to every line.
FIXES = [
    (r'\bMilly\b', 'Miel'),
    (r'\bMie\b', 'Miel'),
    (r'\bMielmonteur\b', 'Miel Monteur'),
    (r'\bSven (Schieper|Schipper)\b', 'Sven Skipper'),
    (r'\bScribblen\b', 'Scribbler'),
    (r'\bmisteiland\b', 'Misteiland'),
]
