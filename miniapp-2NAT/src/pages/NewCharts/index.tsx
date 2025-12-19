import React, { useEffect, useState } from 'react';
import { getStatisticsRang15min, router, Text, View } from '@ray-js/ray';
import styles from './index.module.less';
import { NavBar } from '@ray-js/smart-ui';
import { getStatisticsRangHour } from '@ray-js/ray';
import { getStatisticsRangDay } from '@ray-js/ray';
import { Picker } from '@ray-js/components';
import { useDevice } from '@ray-js/panel-sdk';
import CommonCharts from '@ray-js/common-charts';

type RangeType = '15min' | '1hour' | '1day';

export const AlarmSetting = () => {
  const onClickLeft = React.useCallback(() => {
    router.back();
  }, []);

  // 设备ID
  const deviceId = useDevice(device => device.devInfo.devId);

  // 功能点ID
  const [dpid, setDpid] = useState(101);
  const [range, setRange] = useState<RangeType>('1day');
  const [startdate, setStartdate] = useState<string>('');
  const [enddate, setEnddate] = useState<string>('');

  // 被渲染数据
  const [data, setData] = useState<any[]>([]);
  const [time, setTime] = useState<any[]>([]);

  // 渲染方式选择
  const [datatype, setDatatype] = useState('max');
  const [datatime, setDatatime] = useState(3);

  // 日期处理
  const today = new Date();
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

  // 处理日期格式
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

  // 联动逻辑
  useEffect(() => {
    const today = parseDate(todayFormatted);

    // 前一个月的今天
    const prevMonthDate = new Date(today);
    prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
    setPrevMonthFormatted(formatDate(prevMonthDate));

    // 当前月份
    setCurrentMonth(formatMonth(today));

    // 前一个月份
    const prevMonth = new Date(today);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    setPrevMonthOnly(formatMonth(prevMonth));
  }, [todayFormatted]);

  // 手动改"今天"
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

  // 处理渲染时间
  const handleModeChange = (value: RangeType) => {
    setRange(value);
    const today = new Date();
    let formattedDate = '';

    switch (value) {
      case '15min':
        const startOfYear = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
        formattedDate = formatDate(startOfYear);
        setStartdate(formattedDate);
        setEnddate(formatDate(today));
        setDatatime(1);
        break;
      case '1hour':
        formattedDate = formatDate(today);
        setStartdate(formattedDate);
        setEnddate('');
        setDatatime(2);
        break;
      case '1day':
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        formattedDate = formatDate(startOfMonth);
        setStartdate(formattedDate);
        setEnddate(formatDate(today));
        setDatatime(3);
        break;
      default:
        break;
    }
  };

  // 渲染状态选择
  const options = ['最大值', '最小值', '平均值'];
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const handleSelect = (index: number) => {
    setSelectedIndex(index);
    switch (options[index]) {
      case "最大值":
        setDatatype('max');
        break;
      case "最小值":
        setDatatype('min');
        break;
      case "平均值":
        setDatatype('avg');
        break;
      default:
        setDatatype('avg');
    }
  };

  const [current, setCurrent] = React.useState(0);

  // 所有可选的传感器数据
  const sensorOptions = [
    { name: "室内温度", dpid: 101 },
    { name: "室外温度1", dpid: 103 },
    { name: "室外温度2", dpid: 105 },
    { name: "室外温度3", dpid: 107 },
    { name: "大气压", dpid: 109 },
    { name: "平均风速", dpid: 110 },
    { name: "阵风", dpid: 111 },
    { name: "风向", dpid: 112 },
    { name: "1小时雨量", dpid: 113 },
    { name: "今天雨量", dpid: 114 },
    { name: "紫外线指数", dpid: 115 },
    { name: "日照强度", dpid: 116 },
    { name: "露点温度", dpid: 117 },
    { name: "体感温度", dpid: 123 },
    { name: "酷热指数", dpid: 124 },
    { name: "风寒指数", dpid: 125 }
  ];

  const handlePickerChange = (e) => {
    const index = +e.value;
    setCurrent(index);
    setDpid(sensorOptions[index].dpid);
    console.log(`Selected: ${sensorOptions[index].name}, dpid: ${sensorOptions[index].dpid}`);
  };

  async function fetchStatistics(devId, dpId, date, startDay, endDay, startMonth, endMonth, datatime, datatype) {
    const data = [];
    const time = [];

    try {
      if (datatime === 1) {
        await getStatisticsRang15min({ devId, dpId, date, type: datatype }).then(response => {
          Object.entries(response).forEach(([entryTime, value]) => {
            time.push(entryTime);
            data.push(value);
          });
        });
      } else if (datatime === 2) {
        await getStatisticsRangHour({ devId, dpId, date, type: datatype }).then(response => {
          Object.entries(response).forEach(([entryTime, value]) => {
            time.push(entryTime);
            data.push(value);
          });
        });
      } else if (datatime === 3) {
        await getStatisticsRangDay({ devId, dpId, startDay, endDay, type: datatype }).then(response => {
          Object.entries(response).forEach(([entryTime, value]) => {
            time.push(entryTime);
            data.push(value);
          });
        });
      }

      return { data, time };
    } catch (error) {
      console.error('Error fetching statistics:', error);
      return {};
    }
  }

  // 调用示例
  useEffect(() => {
    fetchStatistics(deviceId, dpid, todayFormatted, prevMonthFormatted, todayFormatted, prevMonthOnly, currentMonth, datatime, datatype)
      .then(data0 => {
        if (!data0 || !data0.time) return;
        
        switch (datatime) {
          case 1:
            setTime(insertTextAtIndex(sliceArrayItems(data0.time, 8, 12), 1, ":"));
            break;
          case 2:
            setTime(appendTextToArray(processArray(data0.time, 2), ":00"));
            break;
          case 3:
            setTime(processArray(data0.time, 4));
            break;
        }
        setData(data0.data);
      });
  }, [deviceId, dpid, datatime, datatype, todayFormatted, prevMonthFormatted]);

  // 数组处理方法
  const processArray = (arr: string[], length: number): string[] => {
    if (!arr) return [];
    return arr.map(item => item.slice(-length));
  };

  const sliceArrayItems = (arr: string[], start: number, end?: number): string[] => {
    if (!arr) return [];
    return arr.map(item => item.slice(start, end));
  };

  const appendTextToArray = (arr: string[], text: string): string[] => {
    if (!arr) return [];
    return arr.map(item => item + text);
  };

  const insertTextAtIndex = (arr: string[], index: number, text: string): string[] => {
    if (!arr) return [];
    return arr.map(item => {
      if (index < 0) return text + item;
      if (index >= item.length) return item + text;
      return item.slice(0, index + 1) + text + item.slice(index + 1);
    });
  };

  // 获取当前数据的单位
  const getUnit = () => {
    switch (dpid) {
      case 101: case 103: case 105: case 107: case 123: case 124: case 125: return '℃';
      case 109: return 'hPa';
      case 110: case 111: return 'm/s';
      case 112: return '°';
      case 113: case 114: return 'mm';
      case 115: return '';
      case 116: return 'W/m²';
      case 117: return '℃';
      default: return '';
    }
  };

  // 判断是否为雨量数据（使用柱状图）
  const isRainfallData = () => {
    return dpid === 113 || dpid === 114;
  };

  return (
    <>
      <NavBar title='历史曲线' leftArrow onClickLeft={onClickLeft} />
      <View className={styles.view}>
        <View className={styles.background}>
          <View className={styles.up}>
            <View className={styles.up_font1}>
              <View style={{ flexDirection: 'row' }}>
                {sensorOptions[current].name}
              </View>
              <Picker
                mode="selector"
                onChange={handlePickerChange}
                range={sensorOptions.map(opt => opt.name)}
                value={current}
              >
                <View className={styles.arrowdown}></View>
              </Picker>
            </View>
          </View>
          <View className={styles.middle}>
            <View className={styles.buttons}>
              <View
                className={range === '15min' ? styles.button_item_click : styles.button_item}
                onClick={() => handleModeChange('15min')}
              >
                时
              </View>
              <View
                className={range === '1hour' ? styles.button_item_click : styles.button_item}
                onClick={() => handleModeChange('1hour')}
              >
                日
              </View>
              <View
                className={range === '1day' ? styles.button_item_click : styles.button_item}
                onClick={() => handleModeChange('1day')}
              >
                月
              </View>
            </View>
            <View className={styles.chartbox}>
              <view>
                <Text className={styles.chartTitle} style={{ color: "gray" }}>
                  {sensorOptions[current].name}: {getUnit()}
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
                  yAxis: {
                    type: 'value',
                  },
                  tooltip: {
                    backgroundColor: 'yellow',
                  },
                  series: [
                    {
                      name: sensorOptions[current].name,
                      data: data,
                      type: isRainfallData() ? 'bar' : 'line',
                      areaStyle: isRainfallData() ? undefined : {
                        color: 'rgba(0, 187, 255, 0.3)',
                      },
                      markPoint: isRainfallData() ? undefined : {
                        data: [
                          { type: 'max', name: '最大值' },
                          { type: 'min', name: '最小值' }
                        ],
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
            </View>
            <View style={{ alignItems: 'center', width: '100%', display: 'flex', flexDirection: 'row', justifyContent: 'center', marginTop: "60rpx" }}>
              <View
                style={{
                  width: 500,
                  height: 50,
                  backgroundColor: '#ccc',
                  borderRadius: 10,
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'row',
                }}
              >
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: `${selectedIndex * 33.33}%`,
                    width: '33.33%',
                    height: '100%',
                    backgroundColor: '#fff',
                    borderRadius: 10,
                    zIndex: 0,
                    transition: 'left 0.3s ease',
                  }}
                />
                {options.map((option, index) => (
                  <View
                    key={option}
                    onTouchEnd={() => handleSelect(index)}
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      alignItems: 'center',
                      zIndex: 1,
                    }}
                  >
                    <Text
                      style={{
                        color: selectedIndex === index ? '#007AFF' : '#000',
                        alignItems: 'center',
                        display: 'flex',
                        justifyContent: 'center',
                        textAlign: 'center',
                      }}
                    >
                      {option}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
          <View className={styles.bottom}>
            <View className={styles.arrowleft} onClick={() => shiftDay(-1)}></View>
            <View className={styles.bottom_text}>{formatDateString(todayFormatted)}</View>
            <View className={styles.arrowright} onClick={() => shiftDay(1)}></View>
          </View>
        </View>
      </View>
    </>
  );
};

export default AlarmSetting;