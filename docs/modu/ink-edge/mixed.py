"""Reuse the real-time capture harness with both ground and airborne enemies."""
import os,sys
from pathlib import Path
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-strike'))
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18914')
import realtime
realtime.out=out
realtime.run=realtime.run.replace("id:'50003'", "id:['50003','50022','50002','50001','50021'][i%5]").replace('scene===3?5:2','scene===3?7:5')
realtime.main()
