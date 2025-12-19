import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Picker, Text, View, getDpsInfos, getStorage, publishDps, router, showToast, usePageEvent } from '@ray-js/ray';
import Styles from './index.module.less';
import { Image, NavBar, Popup } from '@ray-js/smart-ui';
import { useDevice } from '@ray-js/panel-sdk';
import { Button, PickerView, PickerViewColumn, Swiper, SwiperItem, Switch } from '@ray-js/components';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';
import Strings from '@/i18n';

export const TempAlert = () => {


  const [isCelsius, setIsCelsius] = useState(true);

  const onClickLeft = React.useCallback(() => {
    router.back();
  }, []);

  const deviceId = useDevice(device => device.devInfo.devId);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const idMap = { '65': 1, '67': 2, '69': 3, '6b': 4, '6d': 5 };
  const tempIdMap = { 1: '65', 2: '67', 3: '69', 4: '6b' };
  const humidityIdMap = { 1: '66', 2: '68', 3: '6a', 4: '6c' };
  const [receivedIds, setReceivedIds] = useState(['65']);

  // 完整的 items 数据
  const [allItems, setallItems] = useState([
    { id: 1, name: Strings.getLang('Toutdoor'), suffix: '', min: -40, max: 70, humidityMin: 1, humidityMax: 99, switchOn: false },
    { id: 2, name: Strings.getLang('Toutdoor1'), suffix: '', min: -40, max: 70, humidityMin: 1, humidityMax: 99, switchOn: false },
    { id: 3, name: Strings.getLang('Toutdoor2'), suffix: '', min: -40, max: 70, humidityMin: 1, humidityMax: 99, switchOn: false },
    { id: 4, name: Strings.getLang('Toutdoor3'), suffix: '', min: -40, max: 70, humidityMin: 1, humidityMax: 99, switchOn: false },
  ]);

  const [items, setItems] = useState([]);
  
  // 修改为-40到70的范围（共111个值）
  const range = Array.from({ length: 111 }, (_, i) => i - 40);
  const ranges = Array.from({ length: 111 }, (_, i) => i - 40);

  //湿度报警选择范围：
  const humidityRange = Array.from({ length: 99 }, (_, i) => i + 1);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerValue, setPickerValue] = useState([50, 60]); // 默认选中10~20℃
  const [selectedValues, setSelectedValues] = useState([0, 10]);

  const [isHumidityPicker, setIsHumidityPicker] = useState(false);
  const [selectedHumidityValues, setSelectedHumidityValues] = useState([30, 60]);
  useEffect(() => {
    const targetIds = receivedIds.map(id => idMap[id]);
    const filteredItems = allItems.filter(item => targetIds.includes(item.id));
    setItems(filteredItems);
  }, [receivedIds]);

  const updateItemnum = (count: number) => {
    setItems((prevItems) => {
      const currentCount = prevItems.length;
      const newCount = Math.max(1, Math.min(4, count));
      const newItems = [...prevItems];

      if (newCount > currentCount) {
        const baseItem = prevItems[prevItems.length - 1];
        for (let i = currentCount; i < newCount; i++) {
          const newId = i + 1;
          const newSuffix = `-${newId - 1}`;
          newItems.push({
            ...baseItem,
            id: newId,
            suffix: newSuffix,
          });
        }
      } else if (newCount < currentCount) {
        newItems.splice(newCount);
      }

      return newItems.map((item, index) => ({
        ...item,
        id: index + 1,
        name: index === 0 ? 'Indoor' : 'Outdoor',
        suffix: index === 0 ? '\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0' : `-${index}`,
      }));
    });
  };

  const handleSwitchChange = (event, id) => {
    const isChecked = event.detail.value;
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === id ? { ...item, switchOn: isChecked } : item
      )
    );
  };

  const updateItems = useCallback((minValues, maxValues, switchStates) => {
    setItems(prevItems => 
      prevItems.map((item, index) => ({
        ...item,
        max: maxValues[index] ?? item.max,
        min: minValues[index] ?? item.min,
        switchOn: switchStates[index] ?? item.switchOn,
      }))
    );
  }, []);

  const parseTemperatureHex = (hex) => {
    const sign = hex[0];
    const value = parseInt(hex.slice(1), 16);
    return sign === '1' ? -(1030 - value) / 10 : value / 10;
  };


  //温度上下限处理逻辑函数：
  function encodeTemperatureToHex(temp) {
    // 标准 8 位补码转换
    if (temp < -128 || temp > 127) throw new Error('超出补码范围');
    const int8 = new Int8Array([temp]); // 会自动补码编码
    const hex = int8[0] & 0xFF;         // 转成无符号字节（0~255）
    return hex.toString(16).toUpperCase().padStart(2, '0');
  }

  function decodeHexToTemperature(hexStr) {
    const byte = parseInt(hexStr, 16) & 0xFF;
    const int8 = new Int8Array([byte])[0]; // 自动识别补码负数
    return int8;
  }

  function parseCombinedData(hexString) {
    if (hexString.length % 8 !== 0) {
      console.error("上报数据长度错误");
      return {
        tempMaxArray: [],
        tempMinArray: [],
        tempSwitchArray: [],
        humMaxArray: [],
        humMinArray: [],
        humSwitchArray: []
      };
    }

    const segments = [];
    for (let i = 0; i < hexString.length; i += 8) {
      segments.push(hexString.slice(i, i + 8));
    }

    const tempMap = { '65': 1, '67': 2, '69': 3, '6b': 4 };
    const humMap = { '66': 1, '68': 2, '6a': 3, '6c': 4 };

    const result = {
      tempMaxArray: [],
      tempMinArray: [],
      tempSwitchArray: [],
      humMaxArray: [],
      humMinArray: [],
      humSwitchArray: []
    };

    for (const seg of segments) {
      const dpid = seg.slice(0, 2);
      const sw = seg.slice(2, 4);
      const maxHex = seg.slice(4, 6);
      const minHex = seg.slice(6, 8);

      const switchOn = sw === '03';

      if (tempMap[dpid]) {
        const i = tempMap[dpid] - 1;
        const maxVal = decodeHexToTemperature(maxHex);
        const minVal = decodeHexToTemperature(minHex);
        result.tempMaxArray[i] = maxVal;
        result.tempMinArray[i] = minVal;
        result.tempSwitchArray[i] = switchOn;
      } else if (humMap[dpid]) {
        const i = humMap[dpid] - 1;
        const maxVal = parseInt(maxHex, 16);
        const minVal = parseInt(minHex, 16);
        result.humMaxArray[i] = maxVal;
        result.humMinArray[i] = minVal;
        result.humSwitchArray[i] = switchOn;
      }
    }

    return result;
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await getDpsInfos({
          devId: deviceId,
          gwId: deviceId,
        });
        var unit = "";
        // 获取报警器数据
        const dp129Item = res.find(item => item.dpId == 129);
        if (dp129Item === undefined || dp129Item.value === undefined) {
          unit = "0100020003000400"; // 默认值
        } else {
          unit = base64ToRaw(dp129Item.value);
        }
        console.log("温度单位",unit.slice(2,4))
        if(unit.slice(2,4) == "00"){
          console.log("摄氏度")
          setIsCelsius(true)
        }
        else{
          console.log("华氏度")
          setIsCelsius(false)
        }

        // 获取 ch_names（取消使用 dp139，改用缓存）
        let ch_names = [];
        // await new Promise<void>((resolve) => {
        //   getStorage({
        //     key: 'ch_names',
        //     success: (storageRes) => {
        //       try {
        //         ch_names = JSON.parse(storageRes.data || '[]');
        //         console.log('本地缓存读取成功:', ch_names);
        //       } catch (e) {
        //         console.warn('解析缓存数据失败:', e);
        //         ch_names = [];
        //       }
        //       resolve();
        //     },
        //     fail: (err) => {
        //       console.error('读取缓存失败:', err);
        //       ch_names = [];
        //       resolve();
        //     }
        //   });
        // });
        
        
        // 更新设备项名称
        const updatedAllItems = updateItemsWithNames(allItems, ch_names);

        // 获取报警器 ID 列表
        const alert = getAlarmInfo(base64ToRaw(res.find(item => item.dpId == 131)?.value || ''));
        const targetIds = alert.codes.map(id => idMap[id]); // [1,2,3,4] 等
        const filteredItems = updatedAllItems.filter(item => targetIds.includes(item.id));

        // 获取温湿度报警数据（合并上报）
        const combinedRaw = base64ToRaw(res.find(item => item.dpId == 128)?.value || '');

        const parsed = parseCombinedData(combinedRaw); // 调用你扩展后的函数

        // 更新报警器数据
        const enrichedItems = filteredItems.map((item, index) => ({
          ...item,
          max: parsed.tempMaxArray[index] ?? item.max,
          min: parsed.tempMinArray[index] ?? item.min,
          humidityMax: parsed.humMaxArray[index] ?? item.humidityMax,
          humidityMin: parsed.humMinArray[index] ?? item.humidityMin,
          switchOn: parsed.tempSwitchArray[index] ?? item.switchOn  // 温湿共用同一开关
        }));

        setallItems(updatedAllItems);
        setItems(enrichedItems);
      } catch (error) {
        console.error("请求失败:", error);
        setItems(allItems.filter(item => item.id <= 4));
      }
    };

    fetchData();
  }, [deviceId]);


  function updateItemsWithNames(allItems, ch_names) {
    if (!Array.isArray(allItems) || !Array.isArray(ch_names) || ch_names.length !== 4) {
      console.error("错误：参数必须是包含4个元素的数组");
      return allItems;
    }

    return allItems.map((item, index) => {
      const chName = ch_names[index];
      const isValidName = chName !== null && chName !== undefined && chName.trim() !== "";

      return {
        ...item,
        name: isValidName ? chName : item.name,
        suffix: isValidName ? item.suffix : ""
      };
    });
  }

  function getAlarmInfo(encoded) {
    const match = encoded.match(/80([0-9a-fA-F]{2,})(?=81|$)/);
    if (!match) return null;

    const payload = match[1];
    const count = parseInt(payload.substring(0, 2), 16);
    const codes = [];

    for (let i = 0; i < count; i++) {
      const code = payload.substring(2 + i * 2, 4 + i * 2);
      if (code.length === 2) {
        codes.push(code);
      }
    }

    return { count, codes };
  }

  const formatTemperature = (temp) => {
    const isNegative = temp < 0;
    const absTemp = Math.abs(temp);
    const paddedValue = absTemp * 10;
    let hexValue;

    if (isNegative) {
      const subtractedValue = 1030 - paddedValue;
      hexValue = subtractedValue.toString(16).padStart(3, '0');
      return `1${hexValue}`;
    } else {
      hexValue = paddedValue.toString(16).padStart(3, '0');
      return `0${hexValue}`;
    }
  };

  const printValues = (id) => {
    const item = items.find(item => item.id === id);
    if (item) {
      const idMap = { 1: '65', 2:"67", 3:"69", 4:"6b" };
      const switchStatus = item.switchOn ? '03' : '00';
      const maxTempHex = toTwosComplementHex((item.max)*10);
      const minTempHex = toTwosComplementHex((item.min)*10);

      const formattedOutput = `${idMap[item.id]}${switchStatus}03${maxTempHex}${minTempHex}`;
      console.log(`${item.name}${item.suffix} - 格式化输出: ${formattedOutput}`);
      return formattedOutput;
    }
    return '';
  };

  function parseTwosComplement(hexStr, bitSize = 16) {
    let intValue = parseInt(hexStr, 16);
    let signBit = 1 << (bitSize - 1);

    if ((intValue & signBit) !== 0) {
      intValue = intValue - (1 << bitSize);
    }
    return intValue;
  }

  function toTwosComplementHex(value, bitSize = 16) {
    let maxValue = (1 << (bitSize - 1)) - 1;
    let minValue = -(1 << (bitSize - 1));

    if (value > maxValue || value < minValue) {
      throw new Error(`Value out of range for ${bitSize}-bit signed integer`);
    }

    if (value < 0) {
      value = (1 << bitSize) + value;
    }

    let hexStr = value.toString(16).toUpperCase();
    let hexLength = bitSize / 4;
    return hexStr.padStart(hexLength, '0');
  }

  const printAllItems = () => {
    const tempParts = items.map(item => {
      const dpid = tempIdMap[item.id];
      const switchHex = item.switchOn ? '03' : '00';
      const fixed = '03';
      // 直接转换为2位十六进制（1字节），不进行补码处理
      const maxHex = encodeTemperatureToHex(item.max);
      const minHex = encodeTemperatureToHex(item.min);
      return `${dpid}${switchHex}${maxHex}${minHex}`;
    });

    const humParts = items.map(item => {
      const dpid = humidityIdMap[item.id];
      const switchHex = item.switchOn ? '03' : '00';
      const fixed = '03';
      // 直接转换为2位十六进制（1字节），不进行补码处理
      const maxHex = item.humidityMax.toString(16).padStart(2, '0');
      const minHex = item.humidityMin.toString(16).padStart(2, '0');
      return `${dpid}${switchHex}${maxHex}${minHex}`;
    });

    const fullPayload = tempParts.concat(humParts).join('');
    console.log("下发数据:",fullPayload)
    publishDps({
      deviceId,
      dps: { 128: fullPayload },
      mode: 1,
      pipelines: [0, 1, 2, 3, 4, 5, 6],
      options: {},
      success: (res) => console.log('温湿度一起下发成功', res),
      fail: (err) => console.error('温湿度下发失败', err)
    });
  };

  usePageEvent('onUnload', () => {
    printAllItems();
  });

  const handlePickerChange = (id, event) => {
    const { column, value } = event.detail;
    const selectedValue = range[value];

    setItems(prevItems =>
      prevItems.map(item =>
        item.id === id
          ? { ...item, [column === 0 ? 'min' : 'max']: selectedValue }
          : item
      )
    );
  };

  const handleMinChange = (id, e) => {
    const index = e.detail.value;
    const newMin = range[index];

    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id
          ? newMin > item.max
            ? (showToast({
                title: "温度下限不能大于温度上限",
                icon: "none",
                duration: 2000,
              }),
              item)
            : { ...item, min: newMin }
          : item
      )
    );
  };

  const handleMaxChange = (id, e) => {
    const index = e.detail.value;
    const newMax = range[index];

    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id
          ? newMax < item.min
            ? (showToast({
                title: "温度上限不能小于温度下限",
                icon: "none",
                duration: 2000,
              }),
              item)
            : { ...item, max: newMax }
          : item
      )
    );
  };

  const handleOpenPicker = (id, min, max, isHumidity = false) => {
    setSelectedItemId(id);
    setIsHumidityPicker(isHumidity);
    if (isHumidity) {
      setPickerValue([min - 1, max - 1]);
    } else {
      setPickerValue([(40 + min), (40 + max)]);
    }
    setPickerVisible(true);
  };

  const handleCancel = () => {
    setPickerVisible(false);
  };

  const handleConfirm = () => {
    if (isHumidityPicker) {
      const selectedMin = humidityRange[pickerValue[0]];
      const selectedMax = humidityRange[pickerValue[1]];

      if (selectedMin < selectedMax) {
        setSelectedHumidityValues([selectedMin, selectedMax]);
        setItems(prevItems =>
          prevItems.map(item =>
            item.id === selectedItemId
              ? { ...item, humidityMin: selectedMin, humidityMax: selectedMax }
              : item
          )
        );
        setPickerVisible(false);
      } else {
        showToast({ title: "湿度下限不能大于上限", icon: "none", duration: 2000 });
      }
    } else {
      const selectedMin = ranges[pickerValue[0]];
      const selectedMax = ranges[pickerValue[1]];
      if (selectedMin < selectedMax) {
        setSelectedValues([selectedMin, selectedMax]);
        setItems(prevItems =>
          prevItems.map(item =>
            item.id === selectedItemId ? { ...item, min: selectedMin, max: selectedMax } : item
          )
        );
        setPickerVisible(false);
      } else {
        showToast({ title: "温度下限不能大于上限", icon: "none", duration: 2000 });
      }
    }
  };

  const handlePickerChanges = (e) => {
    setPickerValue(e.detail.value);
  };

  const printAllTemperatures = () => {
    items.forEach(item => {
      console.log(`报警器 ${item.id}: 上限温度 = ${item.max}°C, 下限温度 = ${item.min}°C`);
    });
  };

  const setAllTemperatures = (newMin, newMax) => {
    setItems(prevItems =>
      prevItems.map((item, index) => {
        if (index < 4) {
          return { ...item, min: newMin, max: newMax };
        }
        return item;
      })
    );
  };

  const initialRender = useRef(true);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    // 检查是否有实际变化
    const hasChanges = items.some(item => {
      const originalItem = allItems.find(original => original.id === item.id);
      return (
        !originalItem ||
        item.min !== originalItem.min ||
        item.max !== originalItem.max ||
        item.humidityMin !== originalItem.humidityMin ||
        item.humidityMax !== originalItem.humidityMax ||
        item.switchOn !== originalItem.switchOn
      );
    });

    if (hasChanges) {
      console.log("报警器数据变化", items);
      // 可以在这里调用自动保存逻辑
      printAllItems(); // 或者直接保存
    }
  }, [items, allItems]);

  return (
    <>
      <NavBar title={Strings.getLang('tempAlarm')} leftArrow onClickLeft={onClickLeft} />
      <view className={Styles.back}>
        <Swiper
          style={{ height: '100%', width: '100%' }}
          duration={120}  // 过渡时间 120ms
          // dots   // 显示指示点
          // dotColor="rgba(0, 197, 246, 0.5)"  // 默认指示点颜色（半透明白色）
          // dotActiveColor="#0e85caff"  // 当前选中指示点颜色（纯白色）
        >
          {/* 第一页：显示第0、1项 */}
          <SwiperItem>
            <view style={{ display: 'flex', flexDirection: 'column', gap: '20rpx' }}>
              {items.slice(0, 2).map(item => (
                <view key={item.id} className={Styles.AlertItem}>
                  <view className={Styles.top}>
                    <view className={Styles.title}>
                      <Image width="48rpx" height="48rpx" src={require('@/pages/assets/mount.png')} />
                      <view style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                        <view className={Styles.itemName}>{item.name}</view>
                        {item.suffix && <view>{item.suffix}</view>}
                      </view>
                      <view className={Styles.checkbox}>
                        <Switch checked={item.switchOn} onChange={(event) => handleSwitchChange(event, item.id)} />
                      </view>
                    </view>
                  </view>

                  {/* 温度设置区域 */}
                  <view className={Styles.bottom} onClick={() => handleOpenPicker(item.id, item.min, item.max, false)}>
                    <view className={Styles.bottomImg}>
                      <Image width="56rpx" height="56rpx" src={require('@/pages/assets/AlertTmp.png')} />
                    </view>

                    <view style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {/* 左侧 - 最低温 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tdown.png')} />
                        <view className={Styles.minTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>
                              {isCelsius ? item.min : (item.min * 9 / 5 + 32).toFixed(1)}
                            </text>
                            <text className={Styles.tmpUnit}>
                              {isCelsius ? '℃' : '℉'}
                            </text>
                          </view>
                        </view>
                      </view>

                      {/* 分隔符 */}
                      <view style={{ fontSize: "56rpx", color: "#909092" }}>~</view>

                      {/* 右侧 - 最高温 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <view className={Styles.maxTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>
                              {isCelsius ? item.max : (item.max * 9 / 5 + 32).toFixed(1)}
                            </text>
                            <text className={Styles.tmpUnit}>
                              {isCelsius ? '℃' : '℉'}
                            </text>
                          </view>
                        </view>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tup.png')} />
                      </view>
                    </view>
                  </view>

                  {/* 湿度设置区域 */}
                  <view className={Styles.bottom} onClick={() => handleOpenPicker(item.id, item.humidityMin, item.humidityMax, true)}>
                    <view className={Styles.bottomImg}>
                      <Image width="56rpx" height="56rpx" src={require('@/pages/assets/Thum.png')} />
                    </view>

                    <view style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {/* 左侧 - 最低湿度 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tdown.png')} />
                        <view className={Styles.minTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>{item.humidityMin}</text>
                            <text className={Styles.tmpUnit}>%</text>
                          </view>
                        </view>
                      </view>

                      {/* 分隔符 */}
                      <view style={{ fontSize: "56rpx", color: "#909092" }}>~</view>

                      {/* 右侧 - 最高湿度 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <view className={Styles.maxTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>{item.humidityMax}</text>
                            <text className={Styles.tmpUnit}>%</text>
                          </view>
                        </view>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tup.png')} />
                      </view>
                    </view>
                  </view>
                </view>
              ))}
            </view>
          </SwiperItem>

          {/* 第二页：显示第2、3项 */}
          <SwiperItem>
            <view style={{ display: 'flex', flexDirection: 'column', gap: '20rpx' }}>
              {items.slice(2, 4).map(item => (
                <view key={item.id} className={Styles.AlertItem}>
                  <view className={Styles.top}>
                    <view className={Styles.title}>
                      <Image width="48rpx" height="48rpx" src={require('@/pages/assets/mount.png')} />
                      <view style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                        <view className={Styles.itemName}>{item.name}</view>
                        {item.suffix && <view>{item.suffix}</view>}
                      </view>
                      <view className={Styles.checkbox}>
                        <Switch checked={item.switchOn} onChange={(event) => handleSwitchChange(event, item.id)} />
                      </view>
                    </view>
                  </view>

                  {/* 温度设置区域 */}
                  <view className={Styles.bottom} onClick={() => handleOpenPicker(item.id, item.min, item.max, false)}>
                    <view className={Styles.bottomImg}>
                      <Image width="56rpx" height="56rpx" src={require('@/pages/assets/AlertTmp.png')} />
                    </view>

                    <view style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {/* 左侧 - 最低温 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tdown.png')} />
                        <view className={Styles.minTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>
                              {isCelsius ? item.min : (item.min * 9 / 5 + 32).toFixed(1)}
                            </text>
                            <text className={Styles.tmpUnit}>
                              {isCelsius ? '℃' : '℉'}
                            </text>
                          </view>
                        </view>
                      </view>

                      {/* 分隔符 */}
                      <view style={{ fontSize: "56rpx", color: "#909092" }}>~</view>

                      {/* 右侧 - 最高温 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <view className={Styles.maxTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>
                              {isCelsius ? item.max : (item.max * 9 / 5 + 32).toFixed(1)}
                            </text>
                            <text className={Styles.tmpUnit}>
                              {isCelsius ? '℃' : '℉'}
                            </text>
                          </view>
                        </view>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tup.png')} />
                      </view>
                    </view>
                  </view>

                  {/* 湿度设置区域 */}
                  <view className={Styles.bottom} onClick={() => handleOpenPicker(item.id, item.humidityMin, item.humidityMax, true)}>
                    <view className={Styles.bottomImg}>
                      <Image width="56rpx" height="56rpx" src={require('@/pages/assets/Thum.png')} />
                    </view>

                    <view style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {/* 左侧 - 最低湿度 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tdown.png')} />
                        <view className={Styles.minTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>{item.humidityMin}</text>
                            <text className={Styles.tmpUnit}>%</text>
                          </view>
                        </view>
                      </view>

                      {/* 分隔符 */}
                      <view style={{ fontSize: "56rpx", color: "#909092" }}>~</view>

                      {/* 右侧 - 最高湿度 */}
                      <view style={{ display: 'flex', alignItems: 'center' }}>
                        <view className={Styles.maxTmp}>
                          <view className={Styles.tmpContent}>
                            <text className={Styles.tmpValue}>{item.humidityMax}</text>
                            <text className={Styles.tmpUnit}>%</text>
                          </view>
                        </view>
                        <Image width="24rpx" height="24rpx" src={require('@/pages/assets/Tup.png')} />
                      </view>
                    </view>
                  </view>
                </view>
              ))}
            </view>
          </SwiperItem>
        </Swiper>

        {/* picker 弹窗，放在 .back 内部，避免遮挡问题 */}
        {pickerVisible && (
          <View
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              width: '100%',
              background: '#fff',
              padding: '20px',
              borderTop: '1px solid #ccc',
              zIndex: 999
            }}
          >
            <view style={{ width: "100%" }}>
              {isHumidityPicker ? Strings.getLang("humidity"):Strings.getLang("temper") }
            </view>
            <PickerView
              value={pickerValue}
              onChange={handlePickerChanges}
              style={{ transform: 'translateX(160rpx)' }}
            >
              <PickerViewColumn>
                {(isHumidityPicker ? humidityRange : ranges).map((item, index) => (
                  <View key={index}>
                    <view style={{ marginTop: "15rpx" }}>
                      {isHumidityPicker
                        ? item
                        : isCelsius
                          ? item
                          : Math.round((item * 9 / 5 + 32) * 10) / 10}
                    </view>
                  </View>
                ))}
              </PickerViewColumn>
              <PickerViewColumn>
                {(isHumidityPicker ? humidityRange : ranges).map((item, index) => (
                  <View key={index}>
                    <view style={{ marginTop: "15rpx" }}>
                      {isHumidityPicker
                        ? item
                        : isCelsius
                          ? item
                          : Math.round((item * 9 / 5 + 32) * 10) / 10}
                    </view>
                  </View>
                ))}
              </PickerViewColumn>
            </PickerView>

            <View style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px' }}>
              <Button onClick={handleCancel} className={Styles.pickerButtonCancel}>{Strings.getLang("cancelText")}</Button>
              <Button onClick={handleConfirm} className={Styles.pickerButtonConfirm}>{Strings.getLang("confirmText")}</Button>
            </View>
          </View>
        )}
      </view>
    </>


  );
};

export default TempAlert;