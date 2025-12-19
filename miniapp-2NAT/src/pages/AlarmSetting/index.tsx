import React, { useEffect, useState } from 'react';
import { env, exportStatisticsHour, getDpsInfos, getFileSystemManager, getStatisticsConfig, getStatisticsRang15min, getStorage, router, setStorage, showModal, showToast, Text, usePageEvent, View } from '@ray-js/ray';
import styles from './index.module.less';
import { NavBar } from '@ray-js/smart-ui';
import { getStatisticsRangHour, getStatisticsRangDay } from '@ray-js/ray';
import { Input, Picker } from '@ray-js/components';
import { useDevice } from '@ray-js/panel-sdk';
import CommonCharts from '@ray-js/common-charts';
import Strings from '@/i18n';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';

type RangeType = '15min' | '1hour' | '1day';

export const AlarmSetting = () => {
  const onClickLeft = React.useCallback(() => {
    router.back();
  }, []);

  // 设备ID
  const deviceId = useDevice(device => device.devInfo.devId);

  // 下发邮箱：
  const [email,setemail] = useState("");
  const [inputEmail, setInputEmail] = useState('');
  const [showEmailModal, setShowEmailModal] = useState(false);
  //下发到版本低的数据：
  const [senddpid,setSenddpid] = useState<string>('101');
  const [sendname,setSendname] = useState<string>('室外温度');

  // 功能点ID - 统一使用字符串类型
  const [dpid, setDpid] = useState<string>('101');
  const [range, setRange] = useState<RangeType>('1hour');
  const [startdate, setStartdate] = useState<string>('');
  const [enddate, setEnddate] = useState<string>('');

  // 被渲染数据
  const [data, setData] = useState<any[]>([]);
  const [time, setTime] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [units, setUnits] = useState<Record<string, string>>({});
  // 渲染方式选择
  const [datatype, setDatatype] = useState('avg');
  const [datatime, setDatatime] = useState(2);
  const [current, setCurrent] = useState(0);

  // 日期处理
  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  };

  const formatMonth = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}${month}`;
  };

  const parseDate = (str: string): Date => {
    const year = parseInt(str.slice(0, 4), 10);
    const month = parseInt(str.slice(4, 6), 10) - 1;
    const day = parseInt(str.slice(6, 8), 10);
    return new Date(year, month, day);
  };

  const [todayFormatted, setTodayFormatted] = useState<string>(formatDate(new Date()));
  const [prevMonthFormatted, setPrevMonthFormatted] = useState<string>('');
  const [currentMonth, setCurrentMonth] = useState<string>('');
  const [prevMonthOnly, setPrevMonthOnly] = useState<string>('');

  // 处理日期格式显示
  function formatDateString(dateStr: string): string {
    if (!/^\d{8}$/.test(dateStr)) {
      console.error("输入格式不正确，应为8位数字，例如20250310");
      return dateStr;
    }
    const year = dateStr.slice(0, 4);
    const month = dateStr.slice(4, 6);
    const day = dateStr.slice(6, 8);
    return `${year}-${month}-${day}`;
  }

  // 日期联动逻辑
  useEffect(() => {
    const today = parseDate(todayFormatted);
    const prevMonthDate = new Date(today);
    prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
    setPrevMonthFormatted(formatDate(prevMonthDate));
    setCurrentMonth(formatMonth(today));
    const prevMonth = new Date(today);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    setPrevMonthOnly(formatMonth(prevMonth));
  }, [todayFormatted]);

  // 日期切换
  const shiftDay = (days: number) => {
    const today = new Date();
    const currentDate = parseDate(todayFormatted);

    if (days > 0) {
      const formattedToday = formatDate(today);
      if (todayFormatted === formattedToday) {
        console.log("已经是今天，不能再往后加了");
        return;
      }
    }

    currentDate.setDate(currentDate.getDate() + days);
    setTodayFormatted(formatDate(currentDate));
  };

  // 时间范围切换
  const handleModeChange = (value: RangeType) => {
    setRange(value);
    const today = new Date();
    const formattedDate = formatDate(today);
    
    switch (value) {
      case '15min':
        const startOfYear = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
        setStartdate(formatDate(startOfYear));
        setEnddate(formattedDate);
        setDatatime(1);
        break;
      case '1hour':
        setStartdate(formattedDate);
        setEnddate(formattedDate);
        setDatatime(2);
        break;
      case '1day':
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        setStartdate(formatDate(startOfMonth));
        setEnddate(formattedDate);
        setDatatime(3);
        break;
      default:
        break;
    }
  };

  // 传感器选项 - 确保dpid是字符串
  const [sensorOptions, setSensorOptions] = useState([
    { name: Strings.getLang('HoutdoorTemp'), dpid: "101" },
    { name: Strings.getLang('HoutdoorHumidity'), dpid: "102" },
    { name: Strings.getLang('HoutdoorTemp1'), dpid: "103" },
    { name: Strings.getLang('HoutdoorHumidity1'), dpid: "104" },
    { name: Strings.getLang('HoutdoorTemp2'), dpid: "105" },
    { name: Strings.getLang('HoutdoorHumidity2'), dpid: "106" },
    { name: Strings.getLang('HoutdoorTemp3'), dpid: "107" },
    { name: Strings.getLang('HoutdoorHumidity3'), dpid: "108" },
    // { name: Strings.getLang('Hpressure'), dpid: "109" },
    { name: Strings.getLang('HwindSpeed'), dpid: "110" },
    // { name: Strings.getLang('Hgust'), dpid: "111" },
    // { name: Strings.getLang('Hrainfall1h'), dpid: "113" },
    { name: Strings.getLang('Hrainfall'), dpid: "134" },
    { name: Strings.getLang('HuvIndex'), dpid: "115" },
    { name: Strings.getLang('HsolarRadiation'), dpid: "116" },
    // { name: Strings.getLang('HdewPoint'), dpid: "117" },
    // { name: Strings.getLang('HfeelsLike'), dpid: "123" },
    // { name: Strings.getLang('HheatIndex'), dpid: "124" },
    // { name: Strings.getLang('HwindChill'), dpid: "125" }
  ]);

  usePageEvent('onShow', () => {
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
      .then(res => {
        // 默认单位 hex
        const defaultUnitHex = "0100020003000400";

        // 查找 dpId=129
        const dp129 = res.find(item => item.dpId === 129);

        let unitMap;
        if (dp129 && dp129.value) {
          try {
            const rawValue = base64ToRaw(dp129.value);
            console.log("设置单位：", rawValue);
            unitMap = parseUnitHex(rawValue);
          } catch (err) {
            console.warn("dpId 129 解析失败，使用默认单位");
            unitMap = parseUnitHex(defaultUnitHex);
          }
        } else {
          console.warn("dpId 129 不存在或无 value，使用默认单位");
          unitMap = parseUnitHex(defaultUnitHex);
        }

        console.log("单位映射：", unitMap);
        setUnits(unitMap);

        // codeToDpIdMap 构建
        const codeToDpIdMap: Record<string, number> = {};
        res.forEach(item => {
          codeToDpIdMap[item.code] = item.dpId;
        });
        fallbackToLocalNames(codeToDpIdMap);

        // 139 的逻辑如果以后要加可以在这里恢复
      })
      .catch(error => {
        console.error("获取设备数据失败：" + error);
      });
  });

  usePageEvent('onUnload', () => {
    console.log("历史曲线页面销毁")
    setStorage({
      key: 'ChartIndex',
      data:current.toString(),
      success: () => {
        console.log('页面销毁下发缓存index',current);
      },
      fail: (err) => {
        console.error('存储失败', err);
      }
    });
  });

  useEffect(()=>{
    getStorage({
      key: 'ChartIndex',
      success: (res) => {
        try {
          console.log("缓存index,",res)
          if(res.data!==""){
            setCurrent(Number(res.data))
          }
        } catch (err) {
          console.warn('解析缓存index 失败:', err);
        }
      },
      fail: (err) => {
        console.warn('读取缓存index 失败:', err);
      }
    });
    // setCurrent
  },[])

  function fallbackToLocalNames(codeToDpIdMap) {
    // getStorage({
    //   key: 'ch_names',
    //   success: (res) => {
    //     try {
    //       const names = JSON.parse(res.data || '[]');
    //       if (Array.isArray(names) && names.length >= 4) {
    //         console.log('使用本地缓存 ch_names 成功:', names);
    //         buildSensorOptions(names, codeToDpIdMap);
    //       }
    //     } catch (err) {
    //       console.warn('解析本地 ch_names 失败:', err);
    //     }
    //   },
    //   fail: (err) => {
    //     console.warn('读取本地 ch_names 失败:', err);
    //   }
    // });

    
  }

  function buildSensorOptions(ch_names: string[], codeToDpIdMap: Record<string, string | number>) {
    const fullCodeMap = {
      "intemp": ch_names[0] === "" ? Strings.getLang("HoutdoorTemp") : ch_names[0] + Strings.getLang("temper"),
      "inhum": ch_names[0] === "" ? Strings.getLang("HoutdoorHumidity") : ch_names[0] + Strings.getLang("humidity"),
      "ch1temp": ch_names[1] === "" ? Strings.getLang("HoutdoorTemp1") : ch_names[1] + Strings.getLang("temper"),
      "ch1hum": ch_names[1] === "" ? Strings.getLang("HoutdoorHumidity1") : ch_names[1] + Strings.getLang("humidity"),
      "ch2temp": ch_names[2] === "" ? Strings.getLang("HoutdoorTemp2") : ch_names[2] + Strings.getLang("temper"),
      "ch2hum": ch_names[2] === "" ? Strings.getLang("HoutdoorHumidity2") : ch_names[2] + Strings.getLang("humidity"),
      "ch3temp": ch_names[3] === "" ? Strings.getLang("HoutdoorTemp3") : ch_names[3] + Strings.getLang("temper"),
      "ch3hum": ch_names[3] === "" ? Strings.getLang("HoutdoorHumidity3") : ch_names[3] + Strings.getLang("humidity"),
      "pressure": Strings.getLang("Hpressure"),
      "windspeed": Strings.getLang("HwindSpeed"),
      "gustwind": Strings.getLang("Hgust"),
      "uvi": Strings.getLang("HuvIndex"),
      "lux": Strings.getLang("HsolarRadiation"),
      "dewpoint": Strings.getLang("HdewPoint"),
      "feellike": Strings.getLang("HfeelsLike"),
      "heat": Strings.getLang("HheatIndex"),
      "windchill": Strings.getLang("HwindChill"),
      "rain": Strings.getLang("Hrainfall"),
    };

    const finalArray = Object.entries(fullCodeMap)
      .filter(([code]) => codeToDpIdMap.hasOwnProperty(code))
      .map(([code, name]) => ({
        name: name,
        dpid: String(codeToDpIdMap[code])
      }));

    setSensorOptions(finalArray);
  }


  const handlePickerChange = (e) => {
    const index = +e.value;
    setCurrent(index);
    const selectedDpid = sensorOptions[index].dpid;
    setDpid(selectedDpid);
    console.log(`Selected: ${sensorOptions[index].name}, dpid: ${selectedDpid}`);
    setSenddpid(selectedDpid); // 更新可发送到邮箱的dpid
    setSendname(sensorOptions[index].name); // 更新可发送到邮箱的名称
  };

  // 获取统计数据
  async function fetchStatistics(params) {
    const { devId, dpId, datatype, datatime, startDay, endDay, date } = params;
    const data = [];
    const time = [];
    console.log("被渲染内容选择：",datatime)
    try {
      let response;
      if (datatime === 1) {
        response = await getStatisticsRang15min({ 
          devId, 
          dpId, 
          startDay, 
          endDay, 
          type: datatype  // 使用传入的统计类型
        });
      } else if (datatime === 2) {
        response = await getStatisticsRangHour({ 
          devId, 
          dpId, 
          date, 
          type: datatype  // 使用传入的统计类型
        });
      } else if (datatime === 3) {
        response = await getStatisticsRangDay({ 
          devId, 
          dpId, 
          startDay, 
          endDay, 
          type: datatype  // 使用传入的统计类型
        });
      }

      if (response) {
        Object.entries(response).forEach(([entryTime, value]) => {
          time.push(entryTime);
          data.push(value);
        });
        console.log("被渲染原始数据："+JSON.stringify(response))
      }
      console.log("被渲染值："+data)
      console.log("被渲染时间："+time)
      if (dpId === "115") {
        // 将 data 数组中的每一项转换为 number，乘以10，再转回字符串
        const processedData = data.map(item => {
          // 确保转换为数字类型
          const numValue = Number(item);
          // 乘以10并转回字符串
          return String(numValue * 10);
        });
        return { data: processedData, time };
      } else {
        return { data, time };
      }
    } catch (error) {
      console.error('被渲染数据出错:', error);
      console.error('Error fetching statistics:', error);
      throw error;
    }
  }

  useEffect(()=>{
    getStatisticsConfig({
      devId: deviceId,
    })
      .then((response) => {
        console.log("支持的dpid",response);
      })
      .catch();
  },[])

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // 动态确定统计类型：如果是雨量数据则使用'sum'，否则使用用户选择的datatype
        const currentDataType = isRainfallData() ? 'sum' : datatype;
        
        const params = {
          devId: deviceId, 
          dpId: dpid,
          datatype: currentDataType,  // 使用动态确定的统计类型
          datatime,
          startDay: prevMonthFormatted,
          endDay: todayFormatted,
          date: todayFormatted
        };

        const data0 = await fetchStatistics(params);
        
        if (!data0 || !data0.time) {
          console.log("无有效数据");
          setData([]);
          setTime([]);
          return;
        }
        
        // 处理时间数据
        let processedTime;
        switch (datatime) {
          case 1: // 15分钟
            processedTime = data0.time.map(time => 
              `${time.slice(8, 10)}:${time.slice(10, 12)}`
            );
            break;
          case 2: // 小时
            processedTime = data0.time.map(time => 
              `${time.slice(8, 10)}:00`
            );
            break;
          case 3: // 天
            processedTime = data0.time.map(time => 
              time.slice(4, 6) + '/' + time.slice(6, 8)
            );
            break;
          default:
            processedTime = [];
        }

        setTime(processedTime);
        setData(data0.data);

        console.log("当前渲染数据 - dpid:", dpid, {
          time: processedTime,
          data: data0.data,
          isRainfall: isRainfallData(),
          sensorName: sensorOptions[current]?.name,
          statType: currentDataType
        });
      } catch (err) {
        setError(err.message);
        console.error("数据获取失败:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, [deviceId, dpid, datatype, datatime, todayFormatted, prevMonthFormatted, current]);

  // 获取当前数据的单位
  const getUnit = () => {
    console.log("当前dpid",dpid)
    switch (dpid) {
      case '101': case '103': case '105': case '107': case '123':case '117':case '124': case '125': return units.temperature || '℃';
      case '102': case '104': case '106': case '108': return '%';
      case '109': return units.pressure;
      case '110': case '111': return units.wind;
      case '113': case '114': case '134': return units.rainfall;
      case '115':  return '';
      case '116': return 'Klux';
      default: return '';
    }
  };

  // 判断是否为雨量数据
  const isRainfallData = () => {
    return ['113', '114', '134'].includes(dpid);
  };

  function parseUnitHex(unitHex: string): Record<string, string> {
    // 完整的单位映射表，包含所有可能的类型和默认值
    const unitMap: Record<string, Record<string, string>> = {
      '01': { '00': '℃',   '01': '℉',    '02': '--' },  // 温度
      '02': { '00': 'hPa', '01': 'inHg', '02': 'mmHg' }, // 气压
      '03': { '00': 'km/h','01': 'MPH',  '02': 'm/s' },  // 风速
      '04': { '00': 'mm',  '01': 'inch', '02': '--' }    // 降雨量
    };

    // 预定义的默认值（类型+00）
    const defaultValues = {
      '01': '00', // 温度默认℃
      '02': '00', // 气压默认hPa
      '03': '00', // 风速默认km/h
      '04': '00'  // 降雨量默认mm
    };

    const result: Record<string, string> = {};
    
    // 首先设置所有可能的默认值
    for (const typeCode in defaultValues) {
      const unitCode = defaultValues[typeCode];
      const unit = unitMap[typeCode]?.[unitCode] ?? '未知单位';
      switch (typeCode) {
        case '01': result.temperature = unit; break;
        case '02': result.pressure = unit; break;
        case '03': result.wind = unit; break;
        case '04': result.rainfall = unit; break;
      }
    }

    // 然后处理实际传入的数据（覆盖默认值）
    for (let i = 0; i < unitHex.length; i += 4) {
      const typeCode = unitHex.slice(i, i + 2);
      const unitCode = unitHex.slice(i + 2, i + 4);
      
      // 只处理我们知道的类型（01-04）
      if (unitMap[typeCode]) {
        const unit = unitMap[typeCode]?.[unitCode] ?? unitMap[typeCode]?.[defaultValues[typeCode]] ?? '未知单位';
        switch (typeCode) {
          case '01': result.temperature = unit; break;
          case '02': result.pressure = unit; break;
          case '03': result.wind = unit; break;
          case '04': result.rainfall = unit; break;
        }
      }
    }

    return result;
  }

  /// 1. 首先定义单位转换映射和智能转换方法（放在组件外部或文件顶部）
const unitConversionMap = {
  temperature: {
    "01": (v: number) => v * 9 / 5 + 32, // ℃ → ℉
  },
  pressure: {
    "01": (v: number) => v * 0.02953,  // hPa → inHg
    "02": (v: number) => v * 0.75006,  // hPa → mmHg
  },
  windSpeed: {
    "01": (v: number) => v * 0.621371, // km/h → MPH
    "02": (v: number) => v / 3.6,     // km/h → m/s
  },
  rainfall: {
    "01": (v: number) => v * 0.03937, // mm → 英寸
  }
};

// 修改后的单位转换映射
const unitSymbolToCodeMap = {
  temperature: {
    '℉': '01',
  },
  pressure: {
    'inHg': '01',
    'mmHg': '02',
  },
  windSpeed: {
    'MPH': '01',
    'm/s': '02',
  },
  rainfall: {
    'inch': '01'  // 修正：将 inch 映射到 rainfall 类型
  }
};

// 修改智能转换方法
const smartConvertData = (value: number, targetUnit: string): number => {
  let convertedValue: number;
  
  // 首先检查是否是温度单位（特殊处理℉）
  if (targetUnit === '℉') {
    convertedValue = value * 9 / 5 + 32;
  } else {
    // 检查其他单位转换
    convertedValue = value; // 默认不转换
    for (const unitType in unitConversionMap) {
      const codeMap = unitSymbolToCodeMap[unitType];
      if (codeMap && codeMap[targetUnit]) {
        const code = codeMap[targetUnit];
        if (unitConversionMap[unitType][code]) {
          convertedValue = unitConversionMap[unitType][code](value);
          break;
        }
      }
    }
  }
  
  // 保留一位小数（直接切割，不四舍五入）
  return Math.floor(convertedValue * 10) / 10;
};

// 数组转换方法
const smartConvertArray = (data: (string | number)[], targetUnit: string): number[] => {
  return data.map(item => {
    const num = typeof item === 'string' ? parseFloat(item) : item;
    return isNaN(num) ? 0 : smartConvertData(num, targetUnit);
  });
};

//本地存储测试：
function sendtoemail() {
  console.log("发送数据到邮箱...");
  // 发送数据到邮箱
  exportStatisticsHour({
    devId: deviceId,
    email: email,
    dpExcelQuery: [{ dpId: senddpid, name: sendname }],
    date: todayFormatted,
    type: senddpid === "113" || senddpid === "114" || senddpid === "134"?'sum':'avg',
    // type: senddpid === "134"?'sum':'avg',
    lang: 'cn',
    title: Strings.getLang("historyCurve"),
  })
  .then((response) => {
    console.log("发送结果：", response);
    console.log(response);
  })
  .catch();
}

useEffect(() => {
  console.log('email变化:', email);

  // 邮箱正则
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (emailRegex.test(email)) {
    console.log('邮箱格式正确，发送邮件');
    sendtoemail();
    showToast({
      title: Strings.getLang("emailSent"),
      icon: 'none',
    });
  } else if (email) {
    // email非空但格式不正确
    showToast({
      title: Strings.getLang("emailInvalid"),
      icon: 'none',
    });
  }
}, [email]);


getStatisticsRangHour({
  devId: deviceId,
  dpId: '104',
  date: '20250814',
  type: 'avg',
})
  .then((response) => {
    console.log("测试返回数据：",response);
  })
  .catch();

  return (
    <>
      <NavBar title={Strings.getLang("historyCurve")} leftArrow onClickLeft={onClickLeft} />
      <View
        className={styles.view}
        style={{
          backgroundImage: `url(${require('@/pages/assets/BG1.png')})`,
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          minHeight: '100vh',
        }}
      >
        <View className={styles.view}>
          <View className={styles.background}>
            <View className={styles.up}>
              <View className={styles.up_font1}>
                <View style={{ flexDirection: 'row' }}>
                  {sensorOptions[current]?.name || Strings.getLang("loading")}
                </View>
                <Picker
                  mode="selector"
                  onChange={handlePickerChange}
                  range={sensorOptions.map(opt => opt.name)}
                  value={current}
                  cancelText={Strings.getLang("cancelText")}
                  confirmText={Strings.getLang("confirmText")}
                >
                  <View className={styles.arrowdown}></View>
                </Picker>
              </View>
            </View>
            <View className={styles.middle}>
              <View className={styles.buttons}>
                <View
                  className={range === '1hour' ? styles.button_item_click : styles.button_item}
                  onClick={() => handleModeChange('1hour')}
                >
                  {Strings.getLang('day')}
                </View>
                <View
                  className={range === '1day' ? styles.button_item_click : styles.button_item}
                  onClick={() => handleModeChange('1day')}
                >
                  {Strings.getLang('month')}
                </View>
              </View>
              <View className={styles.chartbox}>
                {loading && <Text className={styles.loadingText}>{Strings.getLang("loading")}</Text>}
                {error && <Text className={styles.errorText}>{error}</Text>}
                {!loading && !error && (
                  <>
                    <view>
                      <Text className={styles.chartTitle} style={{ color: "gray" }}>
                        {sensorOptions[current]?.name}: {getUnit()}
                      </Text>
                    </view>
                    <CommonCharts
                      unit={getUnit()}
                      option={{
                        backgroundColor: '#fff',
                        xAxis: {
                          type: 'category',
                          data: time,
                        },
                        grid: {  // 新增grid配置
                          // top: 20,
                          right: 30,       // 右侧留出更多空间
                          // bottom: 40,      // 底部增加空间（预防旋转标签）
                          // left: 50,
                          containLabel: true // 确保标签在grid内
                        },
                        yAxis: {
                          type: 'value',
                        },
                        tooltip: {
                          backgroundColor: 'yellow',
                        },
                        series: [
                          {
                            name: sensorOptions[current]?.name,
                            data: (() => {
                              const currentUnit = getUnit();
                              const convertedData = smartConvertArray(data, currentUnit);
                              
                              // 打印调试信息（只打印前5条避免控制台拥堵）
                              console.group('单位转换调试');
                              console.log('当前单位:', currentUnit);
                              console.log('原始数据:', data.slice(0, 5));
                              console.log('转换后数据:', convertedData.slice(0, 5));
                              console.groupEnd();
                              
                              return convertedData;
                              
                            })(),
                            type: isRainfallData() ? 'bar' : 'line',
                            areaStyle: isRainfallData() ? undefined : {
                              color: 'rgba(0, 187, 255, 0.3)',
                            },
                            itemStyle: isRainfallData() ? {
                              color: '#0090FF'
                            } : undefined,
                          },
                        ],
                        dataZoom: [
                          {
                            type: 'inside',
                            start: 80,
                            end: 100,
                          },
                        ],
                      }}
                    />
                  </>
                )}
              </View>
            </View>
            <View className={styles.bottom}>
              <View className={styles.arrowleft} onClick={() => shiftDay(-1)}></View>
              <View className={styles.bottom_text}>{formatDateString(todayFormatted)}</View>
              <View className={styles.arrowright} onClick={() => shiftDay(1)}></View>
            </View>
            <view style={{ 
              display: "flex",
              justifyContent: "center",  // 水平居中
              alignItems: "center",      // 垂直居中（可选）
              // background: "red",
              width: "100%"              // 确保父容器宽度足够
            }}>
              <button 
                onClick={() => setShowEmailModal(true)}
                style={{ marginTop: "20rpx", width: "300rpx" }}
              >
                {Strings.getLang("export")}
              </button>
            </view>
          </View>
        </View>
      </View>
      {/* 弹窗 */}
      {showEmailModal && (
        <View
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 999,
          }}
        >
          <View
            style={{
              backgroundColor: '#fff',
              padding: '20px',
              borderRadius: '8px',
              width: '80%',
            }}
          >
            <Text style={{ fontSize: '16px', marginBottom: '10px' }}>
              {Strings.getLang("email")}:
            </Text>
            <Input
              value={inputEmail}
              onInput={(e) => {
                console.log('[输入中]', e?.detail?.value);
                setInputEmail(e?.detail?.value);
              }}
              style={{
                width: '100%',
                padding: '8px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                marginBottom: '15px',
              }}
            />
            <View
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
              }}
            >
              <button
                onClick={() => setShowEmailModal(false)}
                style={{ padding: '8px 16px', background: '#f0f0f0' }}
              >
                {Strings.getLang("cancelText")}
              </button>
              <button
                onClick={() => {
                  console.log('发送：', inputEmail);
                  setemail(inputEmail);
                  setShowEmailModal(false);
                }}
                style={{
                  padding: '8px 16px',
                  background: '#07c160',
                  color: '#fff',
                }}
              >
                {Strings.getLang("export")}
              </button>
            </View>
          </View>
        </View>
      )}
    </>
  );
};

export default AlarmSetting;