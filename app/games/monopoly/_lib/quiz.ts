/**
 * CÂU ĐỐ CỜ TỶ PHÚ (tuỳ chọn phòng): khi bật, người chơi đứng trên một ô "có luật"
 * (đất, bến xe, thuế, Cơ hội / Khí vận, mini game) phải trả lời đúng một câu hỏi
 * về ô đó thì quân mới được đi theo xúc xắc; sai (hoặc hết giờ) thì mất lượt.
 * Ô góc (Bắt đầu, Nhà tù, Lễ hội, Du lịch) không có câu hỏi.
 *
 * Nội dung: kiến thức lịch sử – văn hoá – địa lý ổn định, tránh hỏi địa giới hành chính
 * (nhiều tỉnh đã sáp nhập năm 2025).
 */
import type { TileData } from "@/types/game.types";

export interface QuizQuestion {
  id: string;
  prompt: string;
  /** 3 đáp án */
  options: [string, string, string];
  /** chỉ số đáp án đúng (0..2) */
  correct: number;
  /** gợi ý mua được (không nói thẳng đáp án) */
  clue: string;
  /** điều thú vị hiện ra sau khi trả lời (cả đúng lẫn sai) */
  fact: string;
}

type Q = Omit<QuizQuestion, "id">;

/** Câu hỏi theo tên ô đất (khớp `name` trong boardConfig) */
const BY_PLACE: Record<string, Q[]> = {
  "Lạng Sơn": [
    {
      prompt:
        "Năm 1427, nghĩa quân Lam Sơn của Lê Lợi đại phá quân Minh tại ải nào ở Lạng Sơn?",
      options: ["Ải Chi Lăng", "Đèo Hải Vân", "Đèo Ngang"],
      correct: 0,
      clue: "Tên ải có chữ “Chi”.",
      fact: "Trận Chi Lăng – Xương Giang (1427) tiêu diệt viện binh nhà Minh, buộc quân Minh rút khỏi Đại Việt.",
    },
    {
      prompt: "Lạng Sơn có đường biên giới chung với quốc gia nào?",
      options: ["Lào", "Trung Quốc", "Campuchia"],
      correct: 1,
      clue: "Cửa khẩu Hữu Nghị nằm ở đây.",
      fact: "Cửa khẩu Hữu Nghị ở Lạng Sơn là một trong những cửa khẩu đường bộ lớn nhất phía Bắc.",
    },
  ],
  "Cao Bằng": [
    {
      prompt:
        "Thác nước hùng vĩ nằm trên biên giới Việt – Trung ở Cao Bằng có tên là gì?",
      options: ["Thác Pongour", "Thác Datanla", "Thác Bản Giốc"],
      correct: 2,
      clue: "Tên thác bắt đầu bằng chữ “Bản”.",
      fact: "Thác Bản Giốc trên sông Quây Sơn là một trong những thác nước biên giới lớn nhất châu Á.",
    },
    {
      prompt: "Hang Pác Bó (Cao Bằng) gắn với sự kiện lịch sử nào?",
      options: [
        "Nơi ký Hiệp định Paris",
        "Nơi Chủ tịch Hồ Chí Minh ở và làm việc khi về nước năm 1941",
        "Nơi diễn ra chiến dịch Điện Biên Phủ",
      ],
      correct: 1,
      clue: "Sự kiện xảy ra đầu những năm 1940.",
      fact: "Đầu năm 1941, Nguyễn Ái Quốc về nước, sống ở Pác Bó và đặt tên dòng suối trước hang là suối Lê-nin.",
    },
  ],
  "Hạ Long": [
    {
      prompt:
        "Vịnh Hạ Long được UNESCO công nhận là Di sản thiên nhiên thế giới lần đầu vào năm nào?",
      options: ["1975", "1994", "2010"],
      correct: 1,
      clue: "Vào thập niên 1990.",
      fact: "Hạ Long được công nhận năm 1994 về giá trị thẩm mỹ, rồi lần hai năm 2000 về giá trị địa chất.",
    },
    {
      prompt: "Theo truyền thuyết, tên “Hạ Long” có nghĩa là gì?",
      options: ["Rồng đáp xuống", "Biển xanh", "Núi đá vôi"],
      correct: 0,
      clue: "Liên quan tới một con vật linh thiêng.",
      fact: "Truyền thuyết kể rồng mẹ cùng đàn rồng con hạ xuống nhả ngọc thành đảo đá để ngăn giặc.",
    },
  ],
  "Hà Nội": [
    {
      prompt:
        "Hồ nào ở trung tâm Hà Nội gắn với truyền thuyết vua Lê Lợi trả gươm?",
      options: ["Hồ Tây", "Hồ Trúc Bạch", "Hồ Hoàn Kiếm"],
      correct: 2,
      clue: "Tên hồ có nghĩa là “trả lại gươm”.",
      fact: "Tháp Rùa giữa hồ Hoàn Kiếm được xây vào cuối thế kỷ 19.",
    },
    {
      prompt:
        "Văn Miếu – được xem là trường đại học đầu tiên của Việt Nam – xây năm 1070 dưới triều vua nào?",
      options: ["Lý Thánh Tông", "Trần Nhân Tông", "Lê Thánh Tông"],
      correct: 0,
      clue: "Thuộc nhà Lý.",
      fact: "Năm 1076 vua Lý Nhân Tông lập Quốc Tử Giám bên cạnh Văn Miếu.",
    },
  ],
  "Ninh Bình": [
    {
      prompt: "Kinh đô Hoa Lư ở Ninh Bình là kinh đô của những triều đại nào?",
      options: ["Lý và Trần", "Đinh và Tiền Lê", "Nguyễn"],
      correct: 1,
      clue: "Triều đại của vua Đinh Bộ Lĩnh.",
      fact: "Năm 1010 vua Lý Công Uẩn dời đô từ Hoa Lư ra Thăng Long.",
    },
    {
      prompt:
        "Năm 2014, Quần thể danh thắng Tràng An được UNESCO công nhận là loại di sản nào?",
      options: [
        "Di sản văn hoá phi vật thể",
        "Di sản tư liệu",
        "Di sản hỗn hợp văn hoá và thiên nhiên",
      ],
      correct: 2,
      clue: "Vừa là văn hoá, vừa là thiên nhiên.",
      fact: "Tràng An là di sản hỗn hợp đầu tiên của Việt Nam và Đông Nam Á.",
    },
  ],
  "Thanh Hóa": [
    {
      prompt: "Thành nhà Hồ ở Thanh Hóa được xây chủ yếu bằng vật liệu gì?",
      options: ["Gạch nung", "Những khối đá lớn", "Gỗ lim"],
      correct: 1,
      clue: "Vật liệu rất nặng, có khối nặng hàng chục tấn.",
      fact: "Thành nhà Hồ xây năm 1397, được UNESCO công nhận Di sản văn hoá thế giới năm 2011.",
    },
    {
      prompt: "Bãi biển nổi tiếng nào nằm ở Thanh Hóa?",
      options: ["Sầm Sơn", "Cửa Lò", "Đồ Sơn"],
      correct: 0,
      clue: "Tên có chữ “Sơn”, nhưng không phải Đồ Sơn.",
      fact: "Cửa Lò ở Nghệ An, còn Đồ Sơn ở Hải Phòng.",
    },
  ],
  "Nghệ An": [
    {
      prompt: "Làng Sen ở Nghệ An là quê nội của ai?",
      options: [
        "Chủ tịch Hồ Chí Minh",
        "Đại thi hào Nguyễn Du",
        "Đại tướng Võ Nguyên Giáp",
      ],
      correct: 0,
      clue: "Người đọc Tuyên ngôn độc lập năm 1945.",
      fact: "Làng Sen (Kim Liên) là nơi Chủ tịch Hồ Chí Minh sống thời niên thiếu.",
    },
    {
      prompt: "Dân ca nào của Nghệ Tĩnh được UNESCO công nhận năm 2014?",
      options: ["Quan họ", "Dân ca Ví, Giặm", "Đờn ca tài tử"],
      correct: 1,
      clue: "Hai thể loại hát đi cùng nhau.",
      fact: "Quan họ là của Bắc Ninh, còn Đờn ca tài tử là của Nam Bộ.",
    },
  ],
  "Đà Nẵng": [
    {
      prompt:
        "Đèo nào giữa Huế và Đà Nẵng được mệnh danh “Thiên hạ đệ nhất hùng quan”?",
      options: ["Đèo Ô Quy Hồ", "Đèo Pha Đin", "Đèo Hải Vân"],
      correct: 2,
      clue: "Tên đèo có nghĩa là “biển mây”.",
      fact: "Đường hầm Hải Vân xuyên núi được thông xe năm 2005.",
    },
    {
      prompt:
        "Cây cầu nào ở Đà Nẵng có hình con rồng, phun lửa và nước vào cuối tuần?",
      options: ["Cầu Rồng", "Cầu Long Biên", "Cầu Thê Húc"],
      correct: 0,
      clue: "Tên cầu chính là con vật nó mô phỏng.",
      fact: "Cầu Rồng bắc qua sông Hàn, khánh thành năm 2013.",
    },
  ],
  "Quy Nhơn": [
    {
      prompt:
        "Vùng đất Quy Nhơn – Bình Định là quê hương của phong trào khởi nghĩa nào thế kỷ 18?",
      options: ["Lam Sơn", "Tây Sơn", "Cần Vương"],
      correct: 1,
      clue: "Phong trào của ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ.",
      fact: "Nguyễn Huệ (vua Quang Trung) đại phá quân Thanh mùa xuân năm 1789.",
    },
    {
      prompt: "Bình Định nổi tiếng với môn nghệ thuật nào?",
      options: ["Võ cổ truyền", "Múa rối nước", "Ca trù"],
      correct: 0,
      clue: "“Ai về Bình Định mà coi, con gái Bình Định cầm roi đi quyền”.",
      fact: "Bình Định được gọi là “đất võ”.",
    },
  ],
  "Nha Trang": [
    {
      prompt: "Công trình kiến trúc Chăm Pa nổi tiếng ở Nha Trang là gì?",
      options: ["Tháp Phổ Minh", "Tháp Bà Ponagar", "Tháp Rùa"],
      correct: 1,
      clue: "Thờ nữ thần mẹ xứ sở.",
      fact: "Tháp Bà Ponagar được xây dựng từ khoảng thế kỷ 8 – 13.",
    },
    {
      prompt: "Nha Trang nổi tiếng với loại hình du lịch nào nhất?",
      options: ["Leo núi tuyết", "Biển đảo và lặn ngắm san hô", "Sa mạc"],
      correct: 1,
      clue: "Nghĩ tới vịnh và các hòn đảo.",
      fact: "Vịnh Nha Trang có nhiều đảo như Hòn Mun – nơi có khu bảo tồn biển.",
    },
  ],
  "Phan Thiết": [
    {
      prompt: "Đặc sản nổi tiếng gắn với Phan Thiết từ lâu đời là gì?",
      options: ["Nước mắm", "Tương bần", "Chè búp"],
      correct: 0,
      clue: "Làm từ cá cơm và muối.",
      fact: "Tương bần là đặc sản Hưng Yên; chè búp nổi tiếng ở Thái Nguyên.",
    },
    {
      prompt: "Khu du lịch gần Phan Thiết nổi tiếng với những đồi cát là?",
      options: ["Mũi Cà Mau", "Mũi Né", "Mũi Điện"],
      correct: 1,
      clue: "Tên có chữ “Mũi”, ở ngay cạnh Phan Thiết.",
      fact: "Đồi cát Mũi Né thay đổi hình dạng theo gió nên còn gọi là “đồi cát bay”.",
    },
  ],
  "TP.HCM": [
    {
      prompt: "Trước năm 1976, Thành phố Hồ Chí Minh mang tên gì?",
      options: ["Gia Lâm", "Biên Hòa", "Sài Gòn"],
      correct: 2,
      clue: "Tên vẫn còn trong tên một con sông.",
      fact: "Năm 1976, Sài Gòn – Gia Định được đổi tên thành Thành phố Hồ Chí Minh.",
    },
    {
      prompt:
        "Trưa 30/4/1975, xe tăng quân giải phóng húc đổ cổng công trình nào?",
      options: ["Nhà thờ Đức Bà", "Dinh Độc Lập", "Bưu điện thành phố"],
      correct: 1,
      clue: "Nơi làm việc của tổng thống chính quyền Sài Gòn.",
      fact: "Dinh Độc Lập (Hội trường Thống Nhất) nay là di tích quốc gia đặc biệt.",
    },
  ],
  "Cần Thơ": [
    {
      prompt: "Chợ nổi nổi tiếng nhất Cần Thơ là chợ nào?",
      options: ["Chợ nổi Cái Răng", "Chợ Bến Thành", "Chợ Đồng Xuân"],
      correct: 0,
      clue: "Họp trên sông, tên có chữ “Cái”.",
      fact: "Ghe bán hàng treo mẫu hàng lên cây “bẹo” để khách nhìn từ xa.",
    },
    {
      prompt: "Thành phố Cần Thơ nằm bên bờ con sông nào?",
      options: ["Sông Hồng", "Sông Hậu", "Sông Đà"],
      correct: 1,
      clue: "Một nhánh của sông Mê Kông.",
      fact: "Cầu Cần Thơ bắc qua sông Hậu, thông xe năm 2010.",
    },
  ],
  "Phú Quốc": [
    {
      prompt: "Phú Quốc – hòn đảo lớn nhất Việt Nam – nằm ở vùng biển nào?",
      options: ["Vịnh Bắc Bộ", "Vịnh Thái Lan", "Vịnh Cam Ranh"],
      correct: 1,
      clue: "Phía tây nam của đất nước.",
      fact: "Phú Quốc rộng gần 600 km², được mệnh danh “đảo Ngọc”.",
    },
    {
      prompt: "Hai đặc sản nổi tiếng của Phú Quốc là gì?",
      options: [
        "Vải thiều và nhãn lồng",
        "Chè và cà phê",
        "Nước mắm và hồ tiêu",
      ],
      correct: 2,
      clue: "Một thứ mặn, một thứ cay.",
      fact: "Nước mắm Phú Quốc làm từ cá cơm ủ trong thùng gỗ.",
    },
  ],
  "Cà Mau": [
    {
      prompt: "Điểm cực Nam trên đất liền của Việt Nam là?",
      options: ["Mũi Cà Mau", "Mũi Né", "Mũi Đại Lãnh"],
      correct: 0,
      clue: "Mang tên chính ô bạn đang đứng.",
      fact: "Mũi Đại Lãnh (mũi Điện) là điểm cực Đông trên đất liền.",
    },
    {
      prompt: "Loại rừng nổi tiếng ven biển Cà Mau là gì?",
      options: ["Rừng thông", "Rừng ngập mặn", "Rừng tre"],
      correct: 1,
      clue: "Rừng mọc ở nơi nước mặn ngập theo thuỷ triều.",
      fact: "Rừng đước Cà Mau là một trong những rừng ngập mặn lớn nhất Việt Nam.",
    },
  ],
  "An Giang": [
    {
      prompt: "Lễ hội Vía Bà Chúa Xứ núi Sam diễn ra ở đâu?",
      options: ["Châu Đốc, An Giang", "Hội An", "Huế"],
      correct: 0,
      clue: "Thành phố biên giới bên sông Hậu.",
      fact: "Lễ hội Vía Bà Chúa Xứ núi Sam được công nhận Di sản văn hoá phi vật thể của nhân loại năm 2024.",
    },
    {
      prompt: "Vùng núi nổi tiếng của An Giang còn được gọi là gì?",
      options: ["Ngũ Hành Sơn", "Tam Đảo", "Thất Sơn (Bảy Núi)"],
      correct: 2,
      clue: "Một con số lớn hơn năm.",
      fact: "Núi Cấm là ngọn cao nhất vùng Bảy Núi.",
    },
  ],
};

/** Câu hỏi chung cho bến xe, thuế, Cơ hội / Khí vận, mini game */
const GENERAL: Q[] = [
  {
    prompt: "Con sông dài nhất chảy qua Việt Nam là?",
    options: ["Sông Hồng", "Sông Mê Kông", "Sông Đồng Nai"],
    correct: 1,
    clue: "Ở Việt Nam nó có tên là Cửu Long.",
    fact: "Sông Mê Kông dài hơn 4.300 km, chảy qua 6 quốc gia.",
  },
  {
    prompt: "Đỉnh núi cao nhất Việt Nam là?",
    options: ["Fansipan", "Ngọc Linh", "Bà Đen"],
    correct: 0,
    clue: "Được gọi là “nóc nhà Đông Dương”.",
    fact: "Fansipan cao hơn 3.100 m, thuộc dãy Hoàng Liên Sơn.",
  },
  {
    prompt: "Ngày Quốc khánh nước Việt Nam là ngày nào?",
    options: ["30/4", "2/9", "19/8"],
    correct: 1,
    clue: "Ngày đọc Tuyên ngôn độc lập.",
    fact: "Ngày 2/9/1945, Chủ tịch Hồ Chí Minh đọc Tuyên ngôn độc lập tại Quảng trường Ba Đình.",
  },
  {
    prompt: "Ai chỉ huy chiến thắng Bạch Đằng năm 938?",
    options: ["Trần Hưng Đạo", "Lý Thường Kiệt", "Ngô Quyền"],
    correct: 2,
    clue: "Người mở đầu thời kỳ độc lập lâu dài.",
    fact: "Năm 1288, Trần Hưng Đạo cũng thắng lớn trên sông Bạch Đằng bằng trận địa cọc.",
  },
  {
    prompt: "Tác giả của Truyện Kiều là ai?",
    options: ["Nguyễn Du", "Nguyễn Trãi", "Hồ Xuân Hương"],
    correct: 0,
    clue: "Đại thi hào quê Hà Tĩnh.",
    fact: "Truyện Kiều gồm 3.254 câu thơ lục bát.",
  },
  {
    prompt: "Chiến thắng Điện Biên Phủ diễn ra vào năm nào?",
    options: ["1945", "1954", "1975"],
    correct: 1,
    clue: "Năm ký Hiệp định Genève.",
    fact: "Chiến dịch kéo dài 56 ngày đêm, kết thúc ngày 7/5/1954.",
  },
  {
    prompt: "Hai Bà Trưng khởi nghĩa chống lại ách đô hộ của ai?",
    options: ["Nhà Đông Hán", "Quân Nguyên Mông", "Nhà Minh"],
    correct: 0,
    clue: "Sự kiện năm 40 sau Công nguyên.",
    fact: "Trưng Trắc và Trưng Nhị dấy binh ở Mê Linh năm 40.",
  },
  {
    prompt: "Đơn vị tiền tệ của Việt Nam là gì?",
    options: ["Bạt", "Yên", "Đồng"],
    correct: 2,
    clue: "Ký hiệu là ₫.",
    fact: "Mã tiền tệ quốc tế của đồng Việt Nam là VND.",
  },
  {
    prompt: "Tết Nguyên Đán được tính theo loại lịch nào?",
    options: ["Âm lịch", "Dương lịch", "Lịch Hồi giáo"],
    correct: 0,
    clue: "Dựa vào chu kỳ của mặt trăng.",
    fact: "Tết Nguyên Đán thường rơi vào cuối tháng 1 hoặc tháng 2 dương lịch.",
  },
  {
    prompt: "Hang động được xem là lớn nhất thế giới nằm ở Việt Nam là?",
    options: ["Động Phong Nha", "Hang Sơn Đoòng", "Động Thiên Đường"],
    correct: 1,
    clue: "Được công bố rộng rãi năm 2009.",
    fact: "Bên trong Sơn Đoòng có cả rừng cây và mây riêng.",
  },
  {
    prompt: "Múa rối nước là nghệ thuật truyền thống gắn với vùng nào?",
    options: ["Tây Nguyên", "Đồng bằng sông Cửu Long", "Đồng bằng Bắc Bộ"],
    correct: 2,
    clue: "Vùng của lúa nước và ao làng phía Bắc.",
    fact: "Nhân vật nổi tiếng nhất của múa rối nước là chú Tễu.",
  },
  {
    prompt:
      "Nhã nhạc cung đình được UNESCO vinh danh là âm nhạc của triều đại nào?",
    options: ["Nhà Lý", "Nhà Trần", "Nhà Nguyễn"],
    correct: 2,
    clue: "Triều đại phong kiến cuối cùng, đóng đô ở Huế.",
    fact: "Nhã nhạc được công nhận kiệt tác di sản truyền khẩu năm 2003.",
  },
  {
    prompt: "Cầu Long Biên ở Hà Nội bắc qua con sông nào?",
    options: ["Sông Đuống", "Sông Hồng", "Sông Tô Lịch"],
    correct: 1,
    clue: "Sông có phù sa màu đỏ.",
    fact: "Cầu Long Biên khánh thành năm 1902, dài khoảng 2,3 km.",
  },
  {
    prompt: "Tuyến đường sắt Bắc – Nam nối Hà Nội với thành phố nào?",
    options: ["Huế", "Đà Nẵng", "Thành phố Hồ Chí Minh"],
    correct: 2,
    clue: "Đi tới tận cuối miền Nam.",
    fact: "Tuyến dài khoảng 1.700 km, hoàn thành năm 1936.",
  },
  {
    prompt: "Áo dài truyền thống Việt Nam có mấy tà áo chính?",
    options: ["Hai", "Bốn", "Một"],
    correct: 0,
    clue: "Một tà trước, một tà sau.",
    fact: "Áo dài thời xưa từng có loại năm thân (áo ngũ thân).",
  },
  {
    prompt:
      "Trống đồng Đông Sơn là hiện vật tiêu biểu của nền văn hoá thời nào?",
    options: ["Thời Văn Lang – Âu Lạc", "Thời nhà Nguyễn", "Thời Pháp thuộc"],
    correct: 0,
    clue: "Thời các vua Hùng.",
    fact: "Trống đồng Ngọc Lũ là một trong những chiếc đẹp nhất từng được tìm thấy.",
  },
];

/** Ô góc / ô không có luật -> không hỏi */
const NO_QUIZ = new Set(["GO", "JAIL", "FESTIVAL", "TRAVEL"]);

const withIds = (prefix: string, list: Q[]): QuizQuestion[] =>
  list.map((q, i) => ({ ...q, id: `${prefix}-${i}` }));

const PLACE_BANK: Record<string, QuizQuestion[]> = Object.fromEntries(
  Object.entries(BY_PLACE).map(([name, list], i) => [
    name,
    withIds(`p${i}`, list),
  ]),
);
const GENERAL_BANK = withIds("g", GENERAL);
const ALL = new Map<string, QuizQuestion>(
  [...Object.values(PLACE_BANK).flat(), ...GENERAL_BANK].map((q) => [q.id, q]),
);

export const QUIZ_PLACES = Object.keys(BY_PLACE);

/** Kho "Bạn có biết" cho tờ báo giữa bàn (trùng với điều thú vị của câu đố: đọc báo là ôn bài) */
export const QUIZ_FACTS: { title: string; body: string }[] = [
  ...Object.entries(BY_PLACE).flatMap(([place, list]) =>
    list.map((q) => ({ title: `Chuyện ở ${place}`, body: q.fact })),
  ),
  ...GENERAL.map((q) => ({ title: "Bạn có biết?", body: q.fact })),
];

/** Ô này có câu hỏi không */
export function tileHasQuiz(tile: Pick<TileData, "type">): boolean {
  return !NO_QUIZ.has(tile.type);
}

/** Danh sách câu hỏi có thể hỏi ở ô này */
export function questionsForTile(
  tile: Pick<TileData, "type" | "name">,
): QuizQuestion[] {
  if (!tileHasQuiz(tile)) return [];
  if (tile.type === "PROPERTY" && PLACE_BANK[tile.name])
    return PLACE_BANK[tile.name];
  return GENERAL_BANK;
}

export function questionById(id: string): QuizQuestion | undefined {
  return ALL.get(id);
}

/** Chọn câu hỏi, tránh lặp lại các câu vừa hỏi (`recent`) nếu còn câu khác */
export function pickQuestion(
  tile: Pick<TileData, "type" | "name">,
  recent: string[],
  rand: () => number = Math.random,
): QuizQuestion | undefined {
  const list = questionsForTile(tile);
  if (list.length === 0) return undefined;
  const fresh = list.filter((q) => !recent.includes(q.id));
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(rand() * pool.length)];
}

/** Gợi ý có thể mua (giá gốc cho ván $10.000, nhân hệ số tiền khởi điểm) */
export type QuizHintKind = "letter" | "eliminate" | "clue";
export const QUIZ_HINT_BASE: Record<QuizHintKind, number> = {
  letter: 150,
  eliminate: 250,
  clue: 300,
};
export const QUIZ_HINT_LABEL: Record<QuizHintKind, string> = {
  letter: "Chữ cái đầu",
  eliminate: "Loại 1 đáp án sai",
  clue: "Lời gợi ý",
};

/** Xác suất máy chơi trả lời đúng theo độ khó */
export const BOT_QUIZ_ACCURACY = {
  easy: 0.55,
  normal: 0.75,
  hard: 0.9,
} as const;

/** Thời gian trả lời và thời gian hiện kết quả (ms) */
export const QUIZ_ANSWER_MS = 25000;
export const QUIZ_RESULT_MS = 3800;
