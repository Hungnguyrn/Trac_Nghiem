/* Lớp bọc localStorage. Mọi chỗ đọc/ghi lưu trữ đều đi qua đây; muốn đổi nơi lưu thì chỉ sửa file này */
export var store={
  get:function(k){return localStorage.getItem(k)},
  set:function(k,v){localStorage.setItem(k,v)},      // có thể ném lỗi khi đầy bộ nhớ: nơi gọi tự bắt
  remove:function(k){localStorage.removeItem(k)}
};
