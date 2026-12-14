# Flower Order Website -- Tóm tắt dự án

> **Phiên bản:** Tổng hợp thảo luận đến Câu 65 + đợt chốt bổ sung 14/12/2026 + đổi sang một đơn một lần giao\
> **Trạng thái:** Đã chốt Business Requirements và Functional
> Requirements; chuẩn bị sang giai đoạn thiết kế\
> **Tên dự án tạm thời:** Flower Order Website

## 1. Tổng quan dự án

Flower Order Website là website thương mại điện tử bán hoa theo hình
thức **đặt hàng trước (pre-order)**. Khách hàng chọn các mẫu hoa có sẵn,
đặt hàng và chọn lịch nhận/giao hoa trong tương lai. Cửa hàng chuẩn bị
hoa theo lịch đã đặt.

-   **Mục tiêu:** Xây dựng sản phẩm thương mại phục vụ hoạt động bán hoa
    theo order.
-   **Nền tảng:** Website responsive, hỗ trợ máy tính và điện thoại.
-   **Mô hình kinh doanh:** Một cửa hàng hoa duy nhất quản lý website.
-   **Sản phẩm:** Các mẫu hoa bó được cửa hàng đăng bán sẵn; khách không
    tự thiết kế bó hoa.
-   **Phạm vi vận hành:** Tập trung vào sản phẩm, đơn hàng, thanh toán,
    lịch giao/nhận và báo cáo. Không xây dựng quản lý kho nguyên liệu
    hoặc hệ thống logistics.

## 2. Đối tượng sử dụng và quyền quản lý

### Khách hàng

-   Có thể đăng ký/đăng nhập tài khoản.
-   Có thể đặt hàng không cần tài khoản (Guest Checkout).
-   Có thể theo dõi đơn hàng và xem lịch sử mua hàng.
-   Có thể lưu sản phẩm yêu thích cả khi đăng nhập và khi là khách vãng
    lai.

### Tài khoản khách hàng

-   Đăng ký bằng **email + mật khẩu**, số điện thoại bắt buộc; có thêm
    **đăng nhập bằng Google**.
-   Khôi phục mật khẩu qua **link gửi về email** (không dùng OTP SMS).
-   Khi đăng ký bằng email/số điện thoại trùng với đơn Guest trước đó,
    các đơn này tự gắn vào lịch sử mua hàng. Danh sách yêu thích lúc
    chưa đăng nhập được gộp vào tài khoản khi đăng nhập.
-   **Sổ người nhận:** khách lưu người nhận + địa chỉ hay dùng để chọn
    lại nhanh khi đặt hàng.
-   Trang thông tin cá nhân: sửa họ tên, số điện thoại, mật khẩu.

### Chủ cửa hàng

-   Là người quản lý website trong phạm vi hiện tại.
-   Quản lý sản phẩm, danh mục, đơn hàng, xác nhận thanh toán, lịch
    nhận/giao và báo cáo.
-   Không có yêu cầu phân quyền nhiều vai trò ở giai đoạn hiện tại.

## 3. Quản lý sản phẩm

Mỗi sản phẩm có các thông tin: - Tên sản phẩm. - Hình ảnh. - Mô tả. -
Giá bán (gắn với từng kích thước, không có giá chung ở cấp sản phẩm). -
Loại hoa. - Kích thước. - Trạng thái kinh doanh.

Quy tắc sản phẩm: - Một sản phẩm có thể có nhiều kích thước. - Mỗi kích
thước có giá riêng. - Có thể lưu nhiều ảnh thực tế chụp từ nhiều góc
độ. - Danh mục dự kiến gồm hoa sinh nhật, hoa kỷ niệm, hoa tốt nghiệp và
các loại hoa bó khác. - Chủ shop tự tạo/sửa/ẩn danh mục (ví dụ danh mục
theo mùa "Hoa 8/3", "Hoa 20/10"). - Một sản phẩm có thể thuộc **nhiều
danh mục**. - Không cho xóa danh mục còn sản phẩm, chỉ cho ẩn. - Khách hàng được nhập ghi chú/yêu cầu riêng cho
shop. Shop không bắt buộc phải phản hồi ghi chú. - Sản phẩm vẫn có thể
được đặt trước vào những ngày mà shop có khả năng cung cấp, kể cả khi
khả năng cung cấp không dựa trên tồn kho hiện tại. - Cần phân biệt trạng
thái kinh doanh của sản phẩm với khả năng cung cấp theo từng ngày.

## 4. Quy tắc đặt hàng và lịch nhận/giao

-   Khách phải đặt trước tối thiểu **24 giờ** so với thời điểm nhận (ngày
    + giờ nhận), tính theo giờ Việt Nam (UTC+7).
-   Khách chọn ngày nhận và giờ nhận cụ thể, nhưng chỉ trong **khung giờ
    giao** của shop.
-   Chủ shop cấu hình khung giờ giao mặc định (ví dụ 7h--21h) và có thể
    điều chỉnh riêng từng ngày. Giờ ngoài khung không cho chọn; khách
    cần giờ đặc biệt thì liên hệ shop qua hotline/Zalo.
-   Một đơn hàng có thể chứa nhiều sản phẩm khác nhau, với số lượng tùy
    chọn.
-   **Một đơn = một lần giao:** đúng một ngày, một giờ, một địa chỉ, một
    người nhận và một lời nhắn thiệp. Muốn gửi đến nơi khác hoặc ngày
    khác thì đặt đơn riêng.
-   Chủ shop tự cấu hình phí giao hàng; mỗi đơn một phí giao, shop sửa
    được trên từng đơn.
-   Shop tự tổ chức việc giao hàng, có thể tự giao hoặc sử dụng đơn vị
    thứ ba. Website không cần tích hợp API vận chuyển, không quản lý
    người giao hàng hoặc mã vận đơn.

### Giới hạn nhận đơn

-   Có giới hạn tổng số đơn mỗi ngày và giới hạn số lượng từng sản phẩm
    theo ngày.
-   "Tổng số đơn/ngày" đếm số **đơn** có ngày giao là ngày đó.
-   Đơn chiếm chỗ trong giới hạn **ngay khi khách đặt**.
-   Đơn không được shop xác nhận thanh toán trong **2 giờ làm việc** kể
    từ lúc đặt sẽ tự hủy và giải phóng giới hạn. Thời gian ngoài giờ làm
    việc không được tính (ví dụ shop làm từ 7h: đơn đặt 23h có hạn đến
    9h sáng hôm sau). Giờ làm việc do chủ shop cấu hình.
-   Không có nút "Tôi đã chuyển khoản" cho khách; shop theo dõi app ngân
    hàng và xác nhận thủ công.
-   Nếu tiền về sau khi đơn đã tự hủy: shop được **khôi phục đơn** nếu
    ngày đó vẫn còn chỗ; nếu hết chỗ thì shop hoàn tiền cho khách.
-   Chủ shop cấu hình giới hạn mặc định và có thể điều chỉnh riêng từng
    ngày.
-   Chủ shop có quyền điều chỉnh giới hạn khi cần.
-   Khi ngày đã hết khả năng nhận đơn, website không cho khách chọn ngày
    đó và hiển thị thông báo.
-   Khi đơn bị hủy, giới hạn nhận đơn được tự động giải
    phóng.

## 5. Giỏ hàng và chức năng mua sắm

Các chức năng Customer Website đã chọn: 1. Tìm kiếm hoa theo tên sản
phẩm. 2. Lọc sản phẩm theo danh mục và giá. 3. Sắp xếp theo giá
tăng/giảm, mới nhất và bán chạy. 4. Giỏ hàng: thêm, xóa và cập nhật số
lượng. 5. Theo dõi đơn hàng. 6. Lịch sử mua hàng. 7. Liên hệ: hotline,
Zalo và thông tin cửa hàng. 8. Yêu thích sản phẩm.

Quy tắc bổ sung: - "Bán chạy" (dùng cho sắp xếp và báo cáo) được tính
theo số lượng trong các đơn đã đặt, không tính đơn đã hủy. - Một giỏ hàng/đơn hàng có thể chứa nhiều sản phẩm. -
Giỏ hàng chỉ gồm sản phẩm, kích thước và số lượng; ngày, giờ và người nhận chọn một lần ở bước thanh toán. - Yêu thích hỗ
trợ cả tài khoản đăng nhập và khách vãng lai. - Khách Guest Checkout có
thể theo dõi đơn bằng mã đơn + số điện thoại, mã đơn + email hoặc đường
link riêng gửi qua email.

## 6. Thông tin cần cung cấp khi đặt hàng

-   **Người đặt:** họ tên, số điện thoại, email (**bắt buộc với khách
    không có tài khoản**; dùng để tra cứu đơn và gửi thông báo).
-   **Giao hàng:** họ tên người nhận, số điện thoại người nhận, địa chỉ,
    ngày và giờ nhận, lời nhắn trên thiệp (nếu có).
-   **Ghi chú** riêng cho shop.

## 7. Quản lý đơn hàng

### Trạng thái

-   Mỗi đơn có **một** trạng thái: **Chờ xác nhận → Đã xác nhận → Đang
    chuẩn bị → Đang giao → Hoàn thành**, hoặc **Đã hủy**.
-   Shop được phép bỏ qua một hoặc nhiều bước khi cần; không bắt buộc đi
    tuần tự.

### Lịch sử trạng thái

Mỗi lần thay đổi trạng thái đơn hàng phải lưu: - Trạng thái cũ. - Trạng
thái mới. - Thời gian thay đổi. - Người thực hiện.

Khách hàng chỉ xem được trạng thái hiện tại và các mốc trạng thái quan
trọng kèm thời gian; không xem toàn bộ lịch sử cập nhật nội bộ của shop.

## 8. Thanh toán và hoàn tiền

### Phương thức thanh toán

Khách được chọn một trong hai phương án: - Thanh toán 100% khi đặt
hàng. - Đặt cọc 30% khi đặt hàng, thanh toán 70% còn lại khi nhận hoa.

Thanh toán trước: - Website hiển thị thông tin tài khoản ngân hàng của
shop. - Khách chuyển khoản trực tiếp, dùng mã đơn hàng làm nội dung
chuyển khoản. - **MVP:** Chủ shop kiểm tra tài khoản ngân hàng và xác
nhận giao dịch thủ công trên Admin Dashboard. - **Tương lai:** Có thể
tích hợp dịch vụ đối soát giao dịch ngân hàng để tự động xác nhận. - Khi
khoản thanh toán bắt buộc của phương thức đã được xác nhận thành công
(100% hoặc 30%), đơn được tự động xác nhận theo quy tắc đã chọn.

Thanh toán phần còn lại: - Với đơn đặt cọc, 70% còn lại được thu khi hoa
được giao tới. - Khách có thể thanh toán bằng tiền mặt hoặc chuyển
khoản. - Shop/người phụ trách giao hàng xác nhận đã thu tiền và cập nhật
trạng thái thanh toán.

### Cấp theo dõi thanh toán

-   Thanh toán được theo dõi theo đơn hàng.
-   Tiền cọc 30% và phần còn lại 70% tính trên tổng giá trị đơn (gồm phí
    giao).

### Sổ thanh toán

-   Mỗi đơn có một **sổ thanh toán** ghi lại từng lần thu/hoàn tiền. Mỗi
    dòng gồm: loại (thu/hoàn), số tiền, hình thức (chuyển khoản/tiền
    mặt), thời gian, người ghi nhận, ghi chú.
-   Các khoản được ghi vào sổ: tiền cọc hoặc thanh toán đủ, tiền chênh
    lệch sau chỉnh sửa, tiền thu khi giao, tiền hoàn khi hủy/giảm giá trị.
-   Đơn luôn hiển thị 4 con số: **tổng giá trị đơn, đã thu, đã hoàn, còn
    phải thu**. Ba con số sau được tính tự động từ sổ.
-   Khi shop sửa tổng giá trị đơn hoặc thêm dòng hoàn tiền, các con số và
    trạng thái tự cập nhật.
-   Sổ thanh toán là nguồn số liệu cho báo cáo đã thu, còn phải thu và
    đã hoàn.

### Trạng thái thanh toán

Trạng thái thanh toán được **hệ thống tự suy ra** từ sổ thanh toán: -
Chưa thanh toán. - Đã đặt cọc (đã thu từ 30% nhưng chưa đủ). - Đã thanh
toán đủ. - Đã hoàn tiền một phần. - Đã hoàn tiền toàn bộ.

### Hủy đơn và chỉnh sửa làm thay đổi giá

-   Hạn hủy và hạn chỉnh sửa dùng chung một quy tắc: phải thực hiện
    trước thời điểm giao/nhận ít nhất **24 giờ** (tính lùi từ ngày + giờ
    nhận đã chọn).
-   Đơn quá hạn thì khách không sửa hoặc hủy được.
-   Khi hủy hợp lệ, hoàn lại 100% khoản đã thanh toán.
-   Chỉnh sửa làm đổi ngày hoặc tăng số lượng phải được kiểm tra lại với
    giới hạn nhận đơn của ngày mới; nếu ngày mới đã hết chỗ thì không
    cho lưu thay đổi và đơn giữ nguyên.
-   Khách được chỉnh sửa đơn trước thời điểm giao/nhận ít nhất 24 giờ.
-   Nếu chỉnh sửa làm tăng giá trị đơn, khách thanh toán phần chênh
    lệch.
-   Nếu chỉnh sửa làm giảm giá trị:
    -   Đã thanh toán cọc 30%: điều chỉnh giảm số tiền còn phải thanh
        toán khi nhận hàng.
    -   Đã thanh toán 100%: shop hoàn phần chênh lệch thủ công.

## 9. Thông báo

Các kênh thông báo: - Zalo. - Email. - Thông báo trên website/tài khoản
khách hàng.

Với Zalo: - Hỗ trợ Zalo Official Account (OA) để gửi tự động. - Đồng
thời shop có thể nhắn tin thủ công.

Thông báo tự động qua Zalo và Email được gửi khi có thay đổi quan
trọng: - Đơn hàng được xác nhận. - Bắt đầu giao hàng. - Hoàn thành. - Bị
hủy.

Khi shop bỏ qua bước hoặc cập nhật không theo thứ tự:

-   Chỉ gửi thông báo cho **trạng thái đích** (ví dụ Chờ xác nhận →
    Hoàn thành: chỉ gửi "Hoàn thành", không gửi các bước bị bỏ qua).
-   Chuyển **lùi** trạng thái (ví dụ Đang giao → Đang chuẩn bị) thì
    **không gửi** thông báo.
-   Mỗi lần đổi trạng thái, shop có tùy chọn **"Không gửi thông báo lần
    này"** (mặc định không chọn), dùng khi shop đã nhắn khách thủ công.

## 10. Admin Dashboard và báo cáo

### Quản lý

Chủ shop cần quản lý: - Sản phẩm và danh mục. - Đơn hàng và trạng thái
đơn. - Xác nhận thanh toán. - Lịch nhận/giao hoa. - Khách
hàng. - Thông tin cửa hàng, tài khoản ngân hàng và chính sách bán hàng.

### Lịch vận hành

-   Có cả danh sách đơn hàng lọc theo ngày và giao diện Calendar.
-   Theo dõi các đơn cần giao hôm nay/ngày mai, đơn chưa chuẩn bị và đơn
    có nguy cơ trễ lịch.

### Dashboard đề xuất

Các thành phần được đề xuất trong thảo luận (chưa phải toàn bộ
requirement bắt buộc): - Đơn hàng hôm nay. - Đơn chờ xác nhận. - Đơn
đang chuẩn bị. - Đơn đang giao. - Doanh thu hôm nay và tháng này. - Tổng
tiền đã thu. - Tổng tiền khách còn phải thanh toán. - Tổng tiền hoàn
trả. - Biểu đồ doanh thu theo thời gian. - Sản phẩm bán chạy. - Số lượng
đơn theo trạng thái.

### Báo cáo

Cửa hàng cần thống kê doanh thu. Các chỉ số đã được đề xuất và ghi nhận
gồm: - Doanh thu theo ngày/tháng/năm. - Số lượng đơn hàng. - Sản phẩm
bán chạy. - Tổng tiền đã thu. - Tổng tiền còn phải thu. - Tổng tiền hoàn
trả.

### Định nghĩa số liệu

Báo cáo và Dashboard tách hai loại số liệu:

-   **Doanh thu:** ghi nhận theo **ngày giao của các đơn đã
    Hoàn thành**, bằng giá trị các đơn đó. Ví dụ đặt 28/1, giao 3/2 →
    tính vào tháng 2. "Doanh thu hôm nay" = giá trị các đơn hoàn thành
    hôm nay.
-   **Dòng tiền** (đã thu, đã hoàn, còn phải thu): ghi nhận theo **ngày
    ghi vào sổ thanh toán**. Ví dụ cọc 28/1 tính vào tháng 1, phần còn
    lại thu 3/2 tính vào tháng 2.

## 11. Những nội dung không thuộc phạm vi hiện tại

-   Không quản lý tồn kho nguyên liệu hoa.
-   Không quản lý người giao hàng, số điện thoại người giao hoặc mã vận
    đơn.
-   Không tích hợp API của đơn vị vận chuyển.
-   Không xây dựng marketplace nhiều cửa hàng.
-   Không yêu cầu nhiều vai trò quản trị trong giai đoạn hiện tại.
-   Không yêu cầu khách tự thiết kế bó hoa.
-   Chưa ưu tiên UI, sitemap, database hoặc lựa chọn công nghệ; hiện tại
    tập trung hoàn thiện requirement nghiệp vụ.

## 12. Các điểm còn cần làm rõ

Các nội dung dưới đây chưa được chốt đầy đủ trong cuộc thảo luận hoặc
cần đặc tả chi tiết hơn:

1.  ~~**Câu 65 -- Hủy một nhóm giao hàng**~~ -- **Không còn áp dụng:**
    đã bỏ nhóm giao hàng (một đơn một lần giao).
2.  ~~**Phân bổ khoản thanh toán cho nhiều nhóm**~~ -- **Không còn áp
    dụng.**
3.  ~~**Giới hạn nhận đơn**~~ -- **Đã chốt:** đếm theo đơn/ngày, chiếm chỗ ngay khi đặt, tự hủy sau 2 giờ làm việc nếu
    chưa xác nhận thanh toán, shop được khôi phục đơn (xem mục 4).
4.  ~~**Giờ nhận tùy ý**~~ -- **Đã chốt:** chỉ cho chọn trong khung giờ
    giao do shop cấu hình (mặc định + theo ngày), xem mục 4.
5.  ~~**Ngày đặt trước tối thiểu một ngày**~~ -- **Đã chốt:** đủ 24 giờ
    trước thời điểm nhận, giờ Việt Nam (xem mục 4).
6.  ~~**Chỉnh sửa đơn trước 24 giờ**~~ -- **Đã chốt:** hạn 24 giờ trước
    giờ giao của đơn; sửa vượt giới hạn ngày mới thì không cho lưu (xem
    mục 8).
7.  ~~**Địa chỉ và người nhận**~~ -- **Đã chốt:** mỗi đơn một người nhận,
    một địa chỉ, một thiệp (xem mục 4, 6).
8.  ~~**Trạng thái thanh toán**~~ -- **Đã chốt:** sổ thanh toán + 5
    trạng thái tự suy ra (xem mục 8).
9.  ~~**Thông báo**~~ -- **Đã chốt:** chỉ báo trạng thái đích, lùi
    trạng thái không báo, có tùy chọn tắt thông báo từng lần (xem mục 9).
10. ~~**Danh mục và dữ liệu sản phẩm**~~ -- **Đã chốt:** shop tự quản
    lý danh mục, sản phẩm thuộc nhiều danh mục, chỉ ẩn không xóa danh
    mục còn sản phẩm (xem mục 3).
11. ~~**Tài khoản khách hàng**~~ -- **Đã chốt:** email + mật khẩu, Google,
    khôi phục qua email, gắn đơn Guest, sổ người nhận (xem mục 2).
12. ~~**Báo cáo doanh thu**~~ -- **Đã chốt:** tách doanh thu (theo ngày
    giao của đơn hoàn thành) và dòng tiền (theo ngày ghi sổ thanh
    toán), xem mục 10.

## 13. Nguyên tắc làm việc và trạng thái dự án

-   Tiếp tục đóng vai trò BA kết hợp Solution Architect.
-   Giữ nguyên requirement người dùng đã xác nhận.
-   Không tự ý giả định thay người dùng.
-   Chủ động phát hiện mâu thuẫn, trường hợp biên và nghiệp vụ còn
    thiếu.
-   Mỗi lần tập trung vào một nhóm câu hỏi nhỏ.
-   Chưa chuyển sang thiết kế UI, sitemap, database hoặc công nghệ cho
    đến khi requirement nghiệp vụ đủ rõ.

**Mốc hiện tại (14/12/2026):** Đã chốt toàn bộ 12 điểm mở ở mục 12, sau
đó đổi sang mô hình một đơn một lần giao.
Requirement nghiệp vụ đủ rõ để chuyển sang giai đoạn thiết kế (sitemap,
UI, database, công nghệ).
