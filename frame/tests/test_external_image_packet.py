"""Cross-language ink plane contract; production C++ parses JS backend output."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
MODULES = ROOT / "frame" / "src" / "modules"


def test_packet_all_cell_shapes_and_positions(tmp_path):
    # Generate one genuine backend packet per shape and theme.
    gen = """
import { buildDemoInkPlane, geometryForSpans } from './app/lib/externalImage/inkPlane.mjs'
import { writeFileSync } from 'node:fs'
for(let cols=1;cols<=4;cols++) for(let rows=1;rows<=4;rows++) {
  const {width,height}=geometryForSpans(cols,rows)
  for(const theme of ['light','dark']) writeFileSync(
    process.argv[1]+'/'+cols+'-'+rows+'-'+theme+'.bin',
    buildDemoInkPlane(width,height,theme,0))
}
"""
    subprocess.run(["node", "--input-type=module", "-e", gen, str(tmp_path)],
                   cwd=ROOT, check=True)
    source = r"""
#include "ExternalImagePacket.h"
#include <cassert>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>
using namespace ExternalImagePacket;
int main(int argc,char** argv) {
  assert(argc==2);
  assert(crc32(reinterpret_cast<const uint8_t*>("123456789"),9)==0xcbf43926U);
  int locations=0;
  for(int cols=1;cols<=4;++cols) for(int rows=1;rows<=4;++rows)
    for(int x=0;x<=4-cols;++x) for(int y=0;y<=4-rows;++y) {
      const Geometry cell={x*200,y*120,cols*200,rows*120};
      const Geometry g=contentGeometry(cell);
      assert(validGeometry(g));
      assert(g.x>=cell.x && g.y>=cell.y && g.x+g.w<=cell.x+cell.w && g.y+g.h<=cell.y+cell.h);
      if(cols==4 && rows==4) assert(g.w==800 && g.h==480);
      else assert(g.w==cell.w-8 && g.h==cell.h-8);
      ++locations;
      for(Theme theme:{Light,Dark}) {
        std::string path=std::string(argv[1])+"/"+std::to_string(cols)+"-"+std::to_string(rows)+"-"+(theme==Light?"light":"dark")+".bin";
        std::ifstream f(path,std::ios::binary);
        std::vector<uint8_t> packet((std::istreambuf_iterator<char>(f)),{});
        View view;
        assert(parse(packet.data(),packet.size(),g,theme,view));
        assert(view.size==payloadSize(g));
        assert(view.bits==packet.data()+kHeaderBytes);
        assert(!parse(packet.data(),packet.size()-1,g,theme,view));
        assert(!view.bits);
        assert(!parse(packet.data(),packet.size(),g,theme==Light?Dark:Light,view));
        Geometry wrong=g; wrong.w-=8;
        assert(!parse(packet.data(),packet.size(),wrong,theme,view));
        packet[0]='X'; assert(!parse(packet.data(),packet.size(),g,theme,view));
        packet[0]='R'; packet[9]=1; assert(!parse(packet.data(),packet.size(),g,theme,view));
        packet[9]=0; packet.back()^=1; assert(!parse(packet.data(),packet.size(),g,theme,view));
        packet.back()^=1; packet.push_back(0); assert(!parse(packet.data(),packet.size(),g,theme,view));
      }
    }
  assert(locations==100);
  assert(!validGeometry({799,0,2,1}));
  assert(payloadSize(contentGeometry({-1,0,1,1}))==0);
  assert(payloadSize({0,0,800,480})==48000);
}
"""
    binary = tmp_path / "packet"
    subprocess.run(["g++", "-std=c++11", "-Wall", "-Wextra", "-Werror",
                    "-I", str(MODULES), "-x", "c++", "-", "-o", str(binary)],
                   input=source, text=True, check=True)
    subprocess.run([str(binary),str(tmp_path)],check=True)


def test_transport_remains_engineering_only():
    src = ROOT / "frame" / "src"
    config = (src / "core" / "Config.h").read_text()
    layout = (src / "core" / "Layout.cpp").read_text()
    module = (src / "modules" / "ModuleExternalImage.cpp").read_text()
    assert "#define FRAME_EXTERNAL_IMAGE_EXPERIMENTAL 0" in config
    assert "MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT" in module
    assert "httpGetAuthExact" in module
    render = module[module.index("bool render(const Cell& cell)"):]
    assert "httpGet" not in render
    assert "drawBitmap(g.x,g.y" in render
    assert "preloadExternalImages" in layout
    profiles = (ROOT / "frame" / "platformio.ini").read_text()
    assert profiles.count("-DFRAME_EXTERNAL_IMAGE_EXPERIMENTAL=1")==1
    assert "[env:alfred_v1_2_external_image_test]" in profiles


def test_actual_module_caches_and_draws_without_network(tmp_path):
    # Compile the production module unchanged with narrow hardware/TLS stubs.
    stubs = {
        "Config.h": r"""
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string>
#define FRAME_EXTERNAL_IMAGE_EXPERIMENTAL 1
extern const char* BASE_URL;
struct String : std::string {
  using std::string::string;
  String(const std::string& s):std::string(s){}
  String(int n):std::string(std::to_string(n)){}
};
""",
        "Types.h": r"""
#pragma once
#include <stdint.h>
struct Cell {int x,y,w,h; uint8_t slot;};
constexpr uint8_t MAX_GRID_CELLS=16;
""",
        "FrameConfig.h": "#pragma once\nenum ThemeKey {THEME_LIGHT,THEME_DARK};\n",
        "DisplayCore.h": r"""
#pragma once
#include <stdint.h>
struct DisplayStub {void drawBitmap(int x,int y,uint8_t* bits,int w,int h,uint16_t ink);};
namespace DisplayCore {DisplayStub& get();}
""",
        "Theme.h": r"""
#pragma once
#include "FrameConfig.h"
#include <stdint.h>
namespace Theme {ThemeKey get();uint16_t ink();}
""",
        "DeviceIdentity.h": r"""
#pragma once
#include "Config.h"
namespace DeviceIdentity {
inline bool hasToken(){return true;} inline bool hasDeviceId(){return true;}
inline String getDeviceId(){return String("frm_test");} inline String getToken(){return String("test");}
}
""",
        "NetClient.h": r"""
#pragma once
#include "Config.h"
class NetClient {public: static bool httpGetAuthExact(const String&,const String&,uint8_t*,size_t,int&);};
""",
        "esp_heap_caps.h": r"""
#pragma once
#include <stddef.h>
#define MALLOC_CAP_SPIRAM 1
#define MALLOC_CAP_8BIT 2
void* heap_caps_malloc(size_t size,int flags);
void heap_caps_free(void* ptr);
""",
    }
    for name, content in stubs.items():
        (tmp_path/name).write_text(content)
    source = r"""
#include "ModuleExternalImage.h"
#include "ExternalImagePacket.h"
#include "DisplayCore.h"
#include "NetClient.h"
#include "Theme.h"
#include <cassert>
#include <cstdlib>
#include <cstring>
using namespace ExternalImagePacket;
const char* BASE_URL="https://re-mind.no";
static ThemeKey current=THEME_LIGHT;
static int downloads=0, draws=0, allocations=0;
static bool corrupt=false, failAlloc=false;
static int expectedX=4, expectedY=4, expectedW=392, expectedH=232;
void* heap_caps_malloc(size_t bytes,int flags){
  assert(flags==3);if(failAlloc)return nullptr;
  ++allocations;return malloc(bytes);
}
void heap_caps_free(void* ptr){assert(ptr);--allocations;free(ptr);}
namespace Theme {
  ThemeKey get(){return current;}
  uint16_t ink(){return current==THEME_DARK?65535:0;}
}
DisplayStub display;
namespace DisplayCore {DisplayStub& get(){return display;}}
void DisplayStub::drawBitmap(int x,int y,uint8_t* bits,int w,int h,uint16_t ink){
  assert(x==expectedX&&y==expectedY&&w==expectedW&&h==expectedH);
  assert(bits[0]==0x80&&bits[(w/8)*h-1]==1);
  assert(ink==(current==THEME_DARK?65535:0));++draws;
}
bool NetClient::httpGetAuthExact(const String& url,const String& token,uint8_t* out,size_t size,int& code){
  assert(token=="test");
  assert(url.find("device_id=frm_test")!=std::string::npos);
  assert(url.find("width="+std::to_string(expectedW))!=std::string::npos);
  assert(url.find("height="+std::to_string(expectedH))!=std::string::npos);
  assert(url.find(current==THEME_DARK?"theme=dark":"theme=light")!=std::string::npos);
  assert(size==kHeaderBytes+payloadSize({expectedX,expectedY,expectedW,expectedH}));
  ++downloads;code=200;memset(out,0,size);
  memcpy(out,"RMI1",4);out[4]=expectedW&255;out[5]=expectedW>>8;
  out[6]=expectedH&255;out[7]=expectedH>>8;out[8]=current==THEME_DARK;
  out[kHeaderBytes]=0x80;out[size-1]=1;
  uint32_t crc=crc32(out+kHeaderBytes,size-kHeaderBytes);
  for(int i=0;i<4;i++)out[12+i]=(crc>>(8*i))&255;
  if(corrupt)out[size-1]^=1;
  return true;
}
int main(){
  Cell cell={0,0,400,240,0};
  ModuleExternalImage::beginRender(current);
  assert(!ModuleExternalImage::render(cell)); // no fetch from drawing
  assert(downloads==0);
  ModuleExternalImage::preload(cell); ModuleExternalImage::preload(cell);
  assert(downloads==1 && allocations==1);
  assert(ModuleExternalImage::render(cell));assert(ModuleExternalImage::render(cell));
  assert(downloads==1&&draws==2);
  Cell wrong=cell;wrong.x=200;assert(!ModuleExternalImage::render(wrong));
  current=THEME_DARK;assert(!ModuleExternalImage::render(cell));
  ModuleExternalImage::beginRender(current);assert(allocations==0);
  // Two distinct cells never share cached pixels or fetch twice per page.
  ModuleExternalImage::preload(cell);
  assert(ModuleExternalImage::render(cell));
  Cell second={400,0,400,240,1};expectedX=404;
  ModuleExternalImage::preload(second);assert(ModuleExternalImage::render(second));
  assert(allocations==2&&downloads==3);
  ModuleExternalImage::finishRender();assert(allocations==0);
  // Fullscreen exactly 800x480, including the last byte, no resize.
  Cell full={0,0,800,480,0};expectedX=expectedY=0;expectedW=800;expectedH=480;
  ModuleExternalImage::beginRender(current);ModuleExternalImage::preload(full);
  assert(ModuleExternalImage::render(full));ModuleExternalImage::finishRender();
  assert(downloads==4&&allocations==0);
  // Reject corruption and do not retry repeatedly inside the render pass.
  corrupt=true;ModuleExternalImage::beginRender(current);ModuleExternalImage::preload(full);
  ModuleExternalImage::preload(full);assert(!ModuleExternalImage::render(full));
  assert(downloads==5&&allocations==0);
  ModuleExternalImage::finishRender();failAlloc=true;corrupt=false;
  ModuleExternalImage::beginRender(current);ModuleExternalImage::preload(full);
  assert(!ModuleExternalImage::render(full));assert(downloads==5&&allocations==0);
  ModuleExternalImage::finishRender();
}
"""
    program=tmp_path/"harness.cpp"
    program.write_text(source)
    binary=tmp_path/"module"
    subprocess.run(["g++","-std=c++11","-Wall","-Wextra","-Werror",
                    "-I",str(tmp_path),"-I",str(MODULES),str(program),
                    str(MODULES/"ModuleExternalImage.cpp"),"-o",str(binary)],check=True)
    subprocess.run([str(binary)],check=True)
