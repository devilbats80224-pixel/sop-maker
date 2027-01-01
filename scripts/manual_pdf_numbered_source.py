"""Exact source printed-number / imperative role reader (no operation authority)."""
import re
# A printed source number is not a step by itself. The exact authored
# command must begin the numbered item (or its explicitly named action
# heading). No TOC, dimensional/pure model/hazard-only/expository item.
printed_number=re.compile(r'^\s*((?:\d+(?:\.\d+)+\.?|\d+[.)]|[A-Za-z][.)]))\s+(\S.*)$',re.S)
imperative=re.compile(r'^(?:please\s+)?(?:make|sign|log|click|press|select|set|enter|input|choose|open|close|wait|load|unload|remove|place|position|check|verify|ensure|confirm|follow|read|turn|switch|adjust|use|apply|connect|disconnect|pump|vent|clean|scrub|wipe|rinse|dry|inspect|repeat|move|rotate|record|proceed|return|take|put|hold|release|lift|lower|install|moisten|dampen|fold|align|start|stop|save|perform|measure|enable|disable|run|fill|insert|pull|push|locate|utilize|attach|detach|indicate|define|replace|contact|refer|prepare|reset|allow|leave|review|complete|go|bring|raise|monitor)\b(?:\s+\S|[.!?])',re.I)
def numbered_source(s):
 m=printed_number.match(s)
 if not m or re.search(r'\.{3,}|\btable of contents\b',s,re.I):return None
 return m.group(1),m.group(2)
def numbered_operation(s):
 item=numbered_source(s)
 if not item:return None
 n,body=item
 # Named action headings such as "Safety Preparation: Follow ..." qualify
 # only when the following actual source text is an imperative.
 phrase=body if imperative.match(body) else body.split(':',1)[1].lstrip() if ':' in body else ''
 if not imperative.match(phrase):return None
 if re.match(r'^(?:(?:load lock|pump|chamber|base|process|transfer|gas|rf|vacuum|scan|sample|stage)\s+(?:pressure|power|flow|speed|rate|temperature|time|range|resolution|size|voltage|current|level))\s*:',phrase,re.I):return None
 # Avoid nominal section headings, e.g. "1. Load Lock", and numeric values.
 # A real command has an actual argument or source qualifier; uppercase
 # inventory labels and lone equipment noun phrases are not commands.
 words=re.findall(r'[A-Za-z]+',phrase)
 if len(words)<2 or re.fullmatch(r'(?i)(?:load lock|open loop|close loop|clean room|start button|stop button|power switch|control panel|turn table)',phrase.strip(' .:')):return None
 return n

if __name__ == '__main__':
 # Positive authored source roles and actual non-operation negatives.
 assert numbered_operation('1. Select the desired recipe from the disk.')=='1.'
 assert numbered_operation('6.3.1 Verify that the valve is closed.')=='6.3.1'
 assert numbered_operation('2. Safety Preparation: Follow all relevant guidelines.')=='2.'
 assert numbered_operation('a. Fill the pail with DI water.')=='a.'
 assert numbered_operation('7. PRESS START.')=='7.'
 assert numbered_operation('1. Scope................................4') is None
 assert numbered_operation('1.16 μm 0.87 μm') is None
 assert numbered_operation('2. All robotic movements are initialized.') is None
 assert numbered_operation('4. Pump pressure: 23 mTorr') is None
 assert numbered_operation('5.2.3 Damaged substrates – Avoid warped substrates.') is None
 assert numbered_operation('3. Open Loop') is None
 assert numbered_operation('7. Model: PAS 5500/300') is None
 assert numbered_operation('6. Never remove stuck wafers by hand.') is None
 print('exact printed-number imperative role controls pass')

# Explicit complete UI commands are not numbered by the author. An actual
# source action plus a UI object is required; an isolated noun, descriptive
# prose, safety reminder, or incomplete/referential sequence is not a step.
ui_command=re.compile(r'^(?:please\s+)?(?:(?:click|press|select|choose|check|uncheck|enter|type)\b\s+\S|indicate\s+(?:the|which)\s+\S)',re.I)
def unnumbered_ui_operation(s):
 return bool(not numbered_source(s) and ui_command.match(s) and re.search(r'[.!?]\s*$',s) and not re.search(r'\.{3,}',s) and not re.match(r'^(?:check|select)\s+(?:list|box|button)\.?$',s,re.I))

if __name__ == '__main__':
 assert unnumbered_ui_operation('Select Job Definition, then select Modify Job.')
 assert unnumbered_ui_operation('Click Exit when finished.')
 assert unnumbered_ui_operation('Indicate the layers where you want to expose alignment marks.')
 assert not unnumbered_ui_operation('Clean CMP Part')
 assert not unnumbered_ui_operation('Ensure all procedures are conducted in accordance with manufacturer and safety guidelines.')
 assert not unnumbered_ui_operation('Click Selection')
 assert not unnumbered_ui_operation('1. Click Selection.')
 assert not unnumbered_ui_operation('Select button.')
 assert not unnumbered_ui_operation('Repeat all steps for each mark.')
 print('exact unnumbered UI source controls pass')
