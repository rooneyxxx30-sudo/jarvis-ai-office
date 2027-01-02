def plan(seconds,text):
    """Keep each local video generation within the short-clip limit."""
    prompts=[s.strip() for s in text.splitlines() if s.strip()]
    if type(seconds) is not int or not 1<=seconds<=300 or not prompts:
        raise ValueError('Введите описание и длину от 1 до 300 секунд.')
    if len(prompts)>seconds:
        raise ValueError('Укажите не меньше одной секунды на строку описания.')
    count=max(len(prompts),(seconds+4)//5)
    step,extra=divmod(seconds,count)
    return [(prompts[i*len(prompts)//count],step+int(i<extra)) for i in range(count)]
