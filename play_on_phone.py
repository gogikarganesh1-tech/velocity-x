"""Preview on another device over your own private Wi-Fi. Serves only the packaged game."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address, ip_network
from pathlib import Path
import socket

FOLDER=Path(__file__).resolve().parent / "dist"
NETWORKS=[ip_network(block) for block in ("192.168.0.0/16","10.0.0.0/8","172.16.0.0/12")]

def local_addresses():
    return sorted({info[4][0] for info in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET)
                   if any(ip_address(info[4][0]) in network for network in NETWORKS)})

class GameOnly(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".webmanifest":"application/manifest+json",".vxz":"application/octet-stream"}
    def list_directory(self,path):
        self.send_error(404)
    def log_message(self,fmt,*args):
        pass

def serve(address,port=8000):
    try:
        server=ThreadingHTTPServer((address,port),partial(GameOnly,directory=str(FOLDER)))
    except OSError:
        if not port:
            raise
        return serve(address,0)
    with server:
        print("Open this address in the phone browser on the same private Wi-Fi",flush=True)
        print(f"http://{address}:{server.server_port}/",flush=True)
        print("Anyone who can reach this local address can play. Press Ctrl+C to stop.",flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__=="__main__":
    ips=local_addresses()
    if not ips:
        raise SystemExit("No private IPv4 address found. Connect to home Wi-Fi and run again.")
    selected=0
    if len(ips)>1:
        for i,ip in enumerate(ips):
            print(i+1,ip)
        value=input("Select your Wi-Fi address by number. Use ipconfig to check. ")
        if not value.isdigit() or not 1<=int(value)<=len(ips):
            raise SystemExit("No address selected.")
        selected=int(value)-1
    serve(ips[selected])
