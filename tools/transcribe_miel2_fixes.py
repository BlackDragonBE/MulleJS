# Corrections for the Whisper output of tools/transcribe_miel2.py: (regex, replacement), applied to every line.
# The spelling of names is checked against a second recognizer (Parakeet TDT 0.6B v3) and against the other clips.
FIXES = [
    (r'\bMilly\b', 'Miel'),
    (r'\bMie\b', 'Miel'),
    (r'\bMielmonteur\b', 'Miel Monteur'),
    (r'\bSven (Schieper|Schipper)\b', 'Sven Skipper'),
    (r'\bSvenskipper\b', 'Sven Skipper'),
    (r'\bScribblen\b', 'Scribbler'),
    (r'\bmisteiland\b', 'Misteiland'),
    (r'\bPeggy Colling\b', 'Peggy PC'),
    (r'\bColonje\b', 'Colonia'),
    (r'\bWikivitamin\b', 'Vicky Vitamine'),
    (r'\bstootmoedigste\b', 'stoutmoedigste'),
    (r'\bkruinige\b', 'kranige'),
    (r'\bNtuket\b', 'Nantucket'),
    (r'\bde juffrouw Beflink\b', 'juffrouw Flink'),
    (r'\bHorizont\b', 'Horizon'),
    (r'\bVrakbaai\b', 'Wrakbaai'),
    (r'(pekelading|piekenlading|pekelaring)', 'pekelharing'),
    (r'vrachtpekelharing', 'vracht pekelharing'),
    (r'\bbotententonstelling\b', 'botententoonstelling'),
]
