"""Exercise actual firmware list planning for sparse, dense, and narrow lists."""
from pathlib import Path
import subprocess


def test_grocery_list_layout(tmp_path):
    src = tmp_path / "grocery.cpp"
    src.write_text(r"""
#include "GroceriesAdaptivePolicy.h"
#include <cassert>
using namespace GroceriesAdaptivePolicy;
int main(){
  auto shortName = [](int, Face face){return 45 + 20 * face;};
  auto longName = [](int, Face face){return 152 + 32 * face;};
  assert(planList(364,160,1,shortName).face == FEATURE);
  assert(planList(364,160,3,shortName).columns == 1);
  assert(planList(364,160,8,shortName).face == REGULAR);
  assert(planList(364,160,8,shortName).columns == 2);
  assert(planList(364,160,4,longName).columns == 1);
  assert(planList(364,160,4,longName).face == REGULAR);
  assert(planList(170,70,3,shortName).visible == 3);
  assert(planList(756,388,40,shortName).visible == 40);
  for(int w=1;w<=4;++w) for(int h=1;h<=4;++h) for(int n=1;n<=40;++n){
    int width=w*196-28, height=h*114-54;
    auto p=planList(width,height,n,shortName);
    assert(p.visible>0 && p.visible<=n);
    assert(p.rows*p.step+p.footer<=height);
    assert((p.footer>0)==(p.visible<n));
    assert(p.columns>=1 && p.columns<=3);
    int total=0;
    for(int col=0;col<p.columns;++col){
      int rows=columnSize(p,col);
      assert(rows>0 && rows<=p.rows);
      total+=rows;
    }
    assert(total==p.visible);
  }
}
""")
    exe = tmp_path / "grocery"
    subprocess.run(["g++", "-std=gnu++11", "-Wall", "-Werror", "-I",
                    str(Path(__file__).parents[1] / "src/modules"), str(src), "-o", str(exe)], check=True)
    subprocess.run([str(exe)], check=True)
